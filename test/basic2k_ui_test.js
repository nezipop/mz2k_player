// basic2k_ui_test.js -- 2K BASIC in the page: a BASIC program tape (MZ-1Z001's, load 545Ch) opened alone asks;
//   [2K BASIC で動かす] starts 2K BASIC and types LOAD and RUN (a BASIC + machine-code tape too); on the MZ-80B it
//   switches to the MZ-2000; while a program runs, no question; the ROM card's 起動 gives Ready.  SB-5520's (515Ch):
//   2K BASIC 80B on the MZ-80B.
//   node test/basic2k_ui_test.js   (testsw/basic/*.mzt)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web'), TS = path.join(__dirname, '..', 'testsw', 'basic');
if (!fs.existsSync(TS + '/GALACTICA_WARSB.mzt')) { console.log('basic2k ui: skipped (no testsw/basic)'); process.exit(0); }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const PIT = path.join(os.tmpdir(), 'PITMAN2000.mzt');
fs.writeFileSync(PIT, Buffer.concat([fs.readFileSync(TS + '/PITMAN2000_BAS.mzt'), fs.readFileSync(TS + '/PITMAN2000_ML.mzt')]));
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = async model => {
    const ctx = await b.newContext({ viewport: { width: 1100, height: 1400 } }), p = await ctx.newPage();
    p.on('pageerror', e => errs.push(String(e)));
    await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
    if (model) { await p.selectOption('#model', model); await p.waitForTimeout(300); }
    p.scr = () => p.evaluate(() => { const m = window.mz, w = m.e8 & 0x20 ? 80 : 40; let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < w; c++) { const ch = m.txt[r * w + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } t += l.trimEnd() + '\n'; } return t; });
    p.dlg = async () => (await p.isVisible('#dlg')) ? await p.textContent('#dlgText') : null;
    p.until = async (re, max) => { let s = '', ms = 0; for (; ms < max; ms += 500) { await p.waitForTimeout(500); s = await p.scr(); if (re.test(s) && !(await p.isVisible('#autoNote'))) break; } return [s, ms]; };
    return [ctx, p];
  };
  // 1. GALACTICA WARS alone: the question, then the game's first screen
  {
    const [ctx, p] = await page();
    await p.setInputFiles('#file', TS + '/GALACTICA_WARSB.mzt'); await p.waitForTimeout(500);
    const d = await p.dlg(); ok(d && /2K BASIC/.test(d) && /MZ-1Z001/.test(d), '1 a BASIC tape: asks about 2K BASIC');
    await p.click('#dlgBtns button:first-child');
    const [s, ms] = await p.until(/GALACTICA WARS/, 120000);
    ok(/GALACTICA WARS/.test(s), `1 [2K BASIC で動かす]: LOAD, RUN, the game after ${(ms / 1000).toFixed(1)} s`);
    // 2. the tape again while it runs: no question
    await p.setInputFiles('#file', TS + '/GALACTICA_WARSB.mzt'); await p.waitForTimeout(500);
    ok(!(await p.dlg()), '2 the tape again while the program runs: no question');
    await ctx.close();
  }
  // 3. BASIC + machine code on one tape, on the MZ-80B: switched to the MZ-2000, the program loads its code and runs
  {
    const [ctx, p] = await page('mz80b');
    await p.setInputFiles('#file', PIT); await p.waitForTimeout(500);
    const d = await p.dlg(); ok(d && /MZ-2000 に切り替えます/.test(d), '3 on the MZ-80B: says it switches');
    await p.click('#dlgBtns button:first-child');
    const [s, ms] = await p.until(/MENU/, 180000);
    const model = await p.evaluate(() => document.getElementById('model').value);
    ok(/MENU/.test(s) && model === 'mz2000', `3 PITMAN2000 (BASIC + machine code): its menu after ${(ms / 1000).toFixed(1)} s, model ${model}`);
    await ctx.close();
  }
  // 3b. TANK (MZ-1Z002's statements, saved at 545Ch): 2K COLOR BASIC; the moon (CIRCLE + PAINT, yellow) drawn
  if (fs.existsSync(TS + '/TANK.mzt')) {
    const [ctx, p] = await page();
    await p.setInputFiles('#file', TS + '/TANK.mzt'); await p.waitForTimeout(500);
    const d = await p.dlg(); ok(d && /2K COLOR BASIC/.test(d) && /MZ-1Z002/.test(d), '3b TANK: asks about 2K COLOR BASIC');
    await p.click('#dlgBtns button:first-child');
    let ms = 0, moon = 0;
    for (; ms < 60000; ms += 500) { await p.waitForTimeout(500); moon = await p.evaluate(() => { const g = window.mz.gram; let n = 0; for (let i = 0; i < 16000; i++) if (g[1][i] & g[2][i] & ~g[0][i]) n++; return n; }); if (moon > 100 && !(await p.isVisible('#autoNote'))) break; }
    ok(moon > 100, `3b TANK runs: yellow drawn after ${(ms / 1000).toFixed(1)} s (${moon} bytes)`);
    await ctx.close();
  }
  // 3c. BLACK ONION (EmuZ .cas, MZ-1Z002's, saved at 655Ch): 2K COLOR BASIC; its first screen (LIFE ... FLOOR ... GOLD)
  const BO = path.join(__dirname, '..', 'testsw', 'BlackOnion.cas');
  if (fs.existsSync(BO)) {
    const [ctx, p] = await page();
    await p.setInputFiles('#file', BO); await p.waitForTimeout(800);
    const d = await p.dlg(); ok(d && /2K COLOR BASIC/.test(d) && /MZ-1Z002/.test(d), '3c BLACK ONION (.cas): asks about 2K COLOR BASIC');
    await p.click('#dlgBtns button:first-child');
    const [s, ms] = await p.until(/LIFE[\s\S]*FLOOR[\s\S]*GOLD/, 120000);
    ok(/LIFE[\s\S]*FLOOR[\s\S]*GOLD/.test(s) && !/Error/.test(s), `3c BLACK ONION runs: its first screen after ${(ms / 1000).toFixed(1)} s`);
    await ctx.close();
  }
  // 3d. the card すぐに試せるもの: its 2K COLOR BASIC gives Ready
  {
    const [ctx, p] = await page();
    await p.click('#b2kcBoot2'); const [s2] = await p.until(/2K COLOR BASIC[\s\S]*Ready/, 8000); ok(/2K COLOR BASIC[\s\S]*Ready/.test(s2), '3d the card\'s 2K COLOR BASIC: Ready');
    await ctx.close();
  }
  // 3e. COPE! (SB-5520's, saved at 515Ch) on the MZ-2000: 2K BASIC 80B, switched to the MZ-80B; its BASIC part loads
  //   its machine code (LOAD in the program)
  const COPE = path.join(__dirname, '..', 'testsw', 'COPE.mzt');
  if (fs.existsSync(COPE)) {
    const [ctx, p] = await page();
    await p.setInputFiles('#file', COPE); await p.waitForTimeout(500);
    const d = await p.dlg(); ok(d && /2K BASIC 80B/.test(d) && /MZ-80B に切り替えます/.test(d), '3e COPE! (515Ch): asks about 2K BASIC 80B, says it switches');
    await p.click('#dlgBtns button:first-child');
    const [s, ms] = await p.until(/LOADING "COPE!\.OBJ"/, 90000);
    const model = await p.evaluate(() => document.getElementById('model').value);
    ok(/LOADING "COPE!\.OBJ"/.test(s) && model === 'mz80b', `3e COPE! runs and loads its code after ${(ms / 1000).toFixed(1)} s, model ${model}`);
    await ctx.close();
  }
  // 3f. the card's 2K BASIC 80B: the MZ-80B, Ready
  {
    const [ctx, p] = await page();
    await p.click('#b2kbBoot2'); const [s2] = await p.until(/2K BASIC 80B[\s\S]*44268 Bytes[\s\S]*Ready/, 8000);
    const model = await p.evaluate(() => document.getElementById('model').value);
    ok(/2K BASIC 80B[\s\S]*Ready/.test(s2) && model === 'mz80b', '3f the card\'s 2K BASIC 80B: Ready on the MZ-80B');
    await ctx.close();
  }
  // 4. the ROM card's 起動: Ready, and a line typed runs
  {
    const [ctx, p] = await page();
    await p.click('#foldRom summary'); await p.click('#b2kBoot');
    const [s] = await p.until(/Ready/, 5000); ok(/Ready/.test(s), '4 起動: 2K BASIC\'s Ready');
    for (const k of ['KeyP', 'KeyR', 'KeyI', 'KeyN', 'KeyT', 'Space', 'Digit1', 'Digit2', 'Digit3', 'Enter']) { await p.keyboard.down(k); await p.waitForTimeout(100); await p.keyboard.up(k); await p.waitForTimeout(120); }
    await p.waitForTimeout(800); const t = await p.scr(); ok(/^ 123$/m.test(t), '4 PRINT 123 answers 123');
    await ctx.close();
  }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(bad ? 'BASIC2K UI: ' + bad + ' FAILED' : 'BASIC2K UI OK');
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
