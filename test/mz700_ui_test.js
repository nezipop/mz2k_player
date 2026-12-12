// mz700_ui_test.js -- the MZ-700 on the page (2026-12-10): in the 機種 menu; without a monitor ROM the player's own
//   monitor (MZP-700) starts, and without a character ROM the player's own characters (4 KB) are used; a
//   monitor ROM opened with 開く goes to the 700's ROM row (by its contents) and starts it; a 4 KB character ROM on the ROM
//   card; the PC's keys go to the 700's matrix (its own cursor keys, SPACE); a machine-code tape opened is started by the
//   machine; the screen keyboard has the 700's keys and F1-F5; the pad's directions are the cursor keys and its buttons
//   SPACE / Z / X; back on the MZ-2000 the keys are the 2000's again; the ROM is kept over a reload.
//   The monitor is the test's own (a few bytes: no Sharp ROM is needed).
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const res = []; const ck = (name, ok, info) => { res.push(ok); console.log((ok ? 'ok   ' : 'FAIL ') + name + (info !== undefined ? '  ' + info : '')); };

// the test's monitor: an entry table of JP's, 0038h JP 1038h, an OUT (E0h),A at 0100h (so it looks like an MZ-700 monitor);
//   at 0050h it sets up the 8255, writes HELLO (display codes 08 05 0C 0C 0F) at D000h, then copies key row 7 (inverted) to
//   D028h and row 6 to D029h for ever
const rom = new Uint8Array(4096).fill(0);
for (let a = 0; a < 0x48; a += 3) { rom[a] = 0xC3; rom[a + 1] = 0x4F; rom[a + 2] = 0x00; }   // JP 004Fh (a RET)
rom.set([0xC3, 0x50, 0x00], 0); rom.set([0xC3, 0x38, 0x10], 0x38); rom[0x4F] = 0xC9;
rom.set([0x31, 0xF0, 0x10, 0x21, 0x03, 0xE0, 0x36, 0x8A, 0x36, 0x01,
  0x21, 0x00, 0xD0, 0x36, 0x08, 0x23, 0x36, 0x05, 0x23, 0x36, 0x0C, 0x23, 0x36, 0x0C, 0x23, 0x36, 0x0F,
  0x3E, 0xF7, 0x32, 0x00, 0xE0, 0x3A, 0x01, 0xE0, 0x2F, 0x32, 0x28, 0xD0,   // 006Bh: row 7 -> D028h
  0x3E, 0xF6, 0x32, 0x00, 0xE0, 0x3A, 0x01, 0xE0, 0x2F, 0x32, 0x29, 0xD0,   // row 6 -> D029h
  0x18, 0xE6], 0x50);
rom.set([0xD3, 0xE0, 0xC9], 0x100);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mz700-'));
fs.writeFileSync(path.join(tmp, 'TESTMON.ROM'), rom);
// a tape: at 1200h, OK on row 10 (display codes 0F 0B) in yellow on black (colour V-RAM DA90h), and a loop
const body = [0x21, 0x90, 0xD1, 0x36, 0x0F, 0x23, 0x36, 0x0B, 0x21, 0x90, 0xD9, 0x36, 0x60, 0x23, 0x36, 0x60, 0xCD, 0x06, 0x00, 0xCD, 0x09, 0x00, 0x18, 0xFE], h = new Uint8Array(128);
h[0] = 1; 'OKTEST\r'.split('').forEach((c, i) => { h[1 + i] = c.charCodeAt(0); });
h[0x12] = body.length; h[0x15] = 0x12; h[0x17] = 0x12;
fs.writeFileSync(path.join(tmp, 'OKTEST.mzt'), Buffer.concat([Buffer.from(h), Buffer.from(body)]));

process.on('unhandledRejection', e => { console.log('FAIL ' + e); process.exit(1); });
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(800);
  const opts = await p.$$eval('#model option', os => os.map(o => o.value + ':' + o.textContent));
  ck('MZ-700 in the 機種 menu', opts.includes('mz700:MZ-700'), opts.join(' '));
  await p.selectOption('#model', 'mz700'); await p.waitForTimeout(200);
  await p.evaluate(() => document.getElementById('screen').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await p.waitForTimeout(800);
  await p.evaluate(() => { document.getElementById('foldRom').open = true; });
  const s0 = await p.evaluate(() => ({ cls: mz.constructor.name, hz: mz.cpuHz, msg: document.getElementById('msg').hidden ? '' : document.getElementById('msg').textContent,
    scr: mz.screenText().split('\n')[0], name: document.getElementById('mon700Name').textContent, cg: !!mz.cg && mz.cg.length, cgName: document.getElementById('cg700Name').textContent }));
  ck('the MZ-700 core at 3.579545 MHz', s0.cls === 'MZ700' && s0.hz === 3579545, JSON.stringify(s0).slice(0, 80));
  ck('no monitor ROM: the player\'s own monitor (MZP-700) starts, nothing to say', /MONITOR MZP-700/.test(s0.scr) && !s0.msg && /MZP-700/.test(s0.name), JSON.stringify(s0.scr) + ' ' + s0.msg.slice(0, 60) + ' ' + s0.name);
  ck('no character ROM: the player\'s own characters (4 KB)', s0.cg === 4096 && /プレイヤーの文字/.test(s0.cgName), s0.cg + ' ' + s0.cgName);
  await p.setInputFiles('#file', path.join(tmp, 'TESTMON.ROM')); await p.waitForTimeout(1200);
  if (await p.isVisible('#dlg')) { console.log('dialog: ' + await p.textContent('#dlgText')); await p.click('#dlgBtns button'); }
  await p.evaluate(() => { document.getElementById('foldRom').open = true; });
  const s1 = await p.evaluate(() => ({ hello: Array.from(mz.vram.slice(0, 5)).join(), name: document.getElementById('mon700Name').textContent, n80: document.getElementById('mon80kName').textContent, msg: document.getElementById('msg').hidden }));
  ck('a monitor ROM opened with 開く goes to the 700 row and starts the machine', s1.hello === '8,5,12,12,15' && /読み込み済み/.test(s1.name) && !/読み込み済み/.test(s1.n80) && s1.msg, JSON.stringify(s1));
  const cg = Buffer.alloc(4096); cg.fill(0xff, 8, 16); fs.writeFileSync(path.join(tmp, 'CG700.ROM'), cg);
  await p.setInputFiles('#cg700File', path.join(tmp, 'CG700.ROM')); await p.waitForTimeout(500);
  const s1b = await p.evaluate(() => ({ cg: mz.cg && mz.cg.length, name: document.getElementById('cg700Name').textContent }));
  ck('a 4 KB character ROM on the 700 row is used at once', s1b.cg === 4096 && /読み込み済み/.test(s1b.name), JSON.stringify(s1b));
  await p.focus('#screen');
  await p.keyboard.down('Space'); await p.waitForTimeout(150);
  let k = await p.evaluate(() => [mz.keys[6], mz.vram[41]]);
  ck('SPACE -> row 6 bit 4 (seen by the program)', k[0] === 16 && k[1] === 16, k.join());
  await p.keyboard.up('Space'); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(150);
  k = await p.evaluate(() => [mz.keys[7], mz.keys[8], mz.vram[40]]);
  ck('↑ -> the 700\'s own ↑ (row 7 bit 5), no SHIFT', k[0] === 32 && k[1] === 0 && k[2] === 32, k.join());
  await p.keyboard.up('ArrowUp'); await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(150);
  k = await p.evaluate(() => [mz.keys[7], mz.vram[40]]);
  ck('← -> row 7 bit 2', k[0] === 4 && k[1] === 4, k.join());
  await p.keyboard.up('ArrowLeft'); await p.waitForTimeout(150);
  k = await p.evaluate(() => [mz.keys[7], mz.keys[6]]);
  ck('let go', k[0] === 0 && k[1] === 0, k.join());
  await p.setInputFiles('#file', path.join(tmp, 'OKTEST.mzt')); await p.waitForTimeout(1200);
  if (await p.isVisible('#dlg')) { console.log('dialog: ' + await p.textContent('#dlgText')); await p.click('#dlgBtns button'); }
  const s2 = await p.evaluate(() => ({ ok: [mz.vram[400], mz.vram[401]].join(), col: mz.vram[0x800 + 400], started: mz.started, name: mz.bootName, guess: Tape.guessModel(mz.tape.files[0].body, mz.tape.files[0].load, mz.tape.files[0].exec) }));
  ck('a tape opened is started by the machine (taken as an MZ-700 tape)', s2.ok === '15,11' && s2.col === 0x60 && s2.started && s2.name === 'OKTEST' && s2.guess === 'mz700', JSON.stringify(s2));
  const px = await p.evaluate(() => { const out = new Uint32Array(640 * 400); mz.render400(out, null, document.getElementById('monitor').value); return [out[10 * 16 * 640 + 0].toString(16), out[0].toString(16), document.getElementById('monitor').value]; });
  ck('in colour (the 機種\'s default monitor): OK\'s place black (yellow on black), the rest blue', px[0] === 'ff000000' && px[1] === 'ffff0000' && px[2] === 'color', px.join());
  // the screen keyboard and the pad (2026-12-10, the author: 700 games move with the cursor keys, decide with SPACE, Z, X)
  const osk = await p.evaluate(() => {
    const o = document.getElementById('osk'), tabs = [...o.querySelectorAll('.tabs button')].map(b => b.textContent);
    const all = [...o.querySelectorAll('.k')].map(k => k.dataset.n || '');
    const pad = o.querySelector('.pane'), keys = [...pad.querySelectorAll('.k')].map(k => k.dataset.n).filter(Boolean);
    return { tabs: tabs.join(), keys: keys.join(), hasTen: all.some(n => /^テ/.test(n)), hasF: all.includes('F1') && all.includes('F5'), ctrl: all.includes('CTRL'), eisu: all.includes('英数') };
  });
  ck('screen keyboard: ゲーム / 文字 / 機能, no 実機, no ten-key; F1-F5, CTRL, 英数', osk.tabs.startsWith('ゲーム,文字,機能') && !osk.tabs.includes('実機') && !osk.hasTen && osk.hasF && osk.ctrl && osk.eisu, JSON.stringify(osk));
  ck('pad default: SPACE, Z, X, CR, SHIFT', ['SPACE', 'Z', 'X', 'CR', 'SHIFT'].every(n => osk.keys.split(',').includes(n)), osk.keys);
  const dirs = await p.evaluate(() => { const pl = window.mzPadPlan ? window.mzPadPlan() : null; return pl ? JSON.stringify(pl.dir) : ''; });
  ck('the pad\'s directions are the cursor keys', /↑/.test(dirs) && /↓/.test(dirs) && /←/.test(dirs) && /→/.test(dirs) && !/"8"/.test(dirs), dirs.slice(0, 120));
  // back to the MZ-2000: its own core and keys
  await p.selectOption('#model', 'mz2000'); await p.waitForTimeout(800);
  await p.focus('#screen'); await p.keyboard.down('Space'); await p.waitForTimeout(150);
  k = await p.evaluate(() => [mz.constructor.name, mz.keys[3], mz.keys[6]]);
  ck('back on the MZ-2000: its core, SPACE = row 3 bit 1', k[0] === 'MZ' && k[1] === 2 && k[2] === 0, k.join());
  await p.keyboard.up('Space');
  // the ROM stays in the browser: reload, choose the MZ-700 again, it starts with the ROM
  await p.reload(); await p.waitForTimeout(800);
  await p.selectOption('#model', 'mz700');
  await p.evaluate(() => document.getElementById('screen').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await p.waitForTimeout(800);
  const s3 = await p.evaluate(() => ({ m: mz.model, hello: Array.from(mz.vram.slice(0, 5)).join(), cg: mz.cg && mz.cg.length }));
  ck('after a reload: the MZ-700 starts from the kept ROMs', s3.m === 'mz700' && s3.hello === '8,5,12,12,15' && s3.cg === 4096, JSON.stringify(s3));
  ck('no script errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  console.log(res.every(x => x) ? 'mz700 ui: all ok' : 'mz700 ui: FAILED');
  process.exit(res.every(x => x) ? 0 : 1);
});
