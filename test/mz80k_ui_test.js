// mz80k_ui_test.js -- the MZ-80K / MZ-1200 on the page (2026-12-10): in the 機種 menu; without a monitor ROM the
//   player's own monitor (MZP-80K) starts; a monitor ROM read on the ROM card starts it; the PC's keys go to the 80K's matrix (SPACE, and ↑ = SHIFT + ↓);
//   a machine-code tape opened is started by the machine (bootTape); back on the MZ-2000 the keys are the 2000's again.
//   The monitor is the test's own (a few bytes: no Sharp ROM is needed).
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const res = []; const ck = (name, ok, info) => { res.push(ok); console.log((ok ? 'ok   ' : 'FAIL ') + name + (info !== undefined ? '  ' + info : '')); };

// the test's monitor: an entry table of JP's (as SP-1002's), 0038h JP 1038h; at 0050h it sets up the 8255, writes
//   HELLO (display codes 08 05 0C 0C 0F) at D000h, then copies key row 9 (inverted) to D028h for ever
const rom = new Uint8Array(4096).fill(0);
for (let a = 0; a < 0x48; a += 3) { rom[a] = 0xC3; rom[a + 1] = 0x4F; rom[a + 2] = 0x00; }   // JP 004Fh (a RET)
rom.set([0xC3, 0x50, 0x00], 0); rom.set([0xC3, 0x38, 0x10], 0x38); rom[0x4F] = 0xC9;
rom.set([0x31, 0xF0, 0x10, 0x21, 0x03, 0xE0, 0x36, 0x8A, 0x36, 0x01,
  0x21, 0x00, 0xD0, 0x36, 0x08, 0x23, 0x36, 0x05, 0x23, 0x36, 0x0C, 0x23, 0x36, 0x0C, 0x23, 0x36, 0x0F,
  0x3E, 0xF9, 0x32, 0x00, 0xE0, 0x3A, 0x01, 0xE0, 0x2F, 0x32, 0x28, 0xD0,   // 006Bh: row 9 -> D028h
  0x3E, 0xF8, 0x32, 0x00, 0xE0, 0x3A, 0x01, 0xE0, 0x2F, 0x32, 0x29, 0xD0,   // row 8 -> D029h
  0x18, 0xE6], 0x50);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mz80k-'));
fs.writeFileSync(path.join(tmp, 'TESTMON.ROM'), rom);
// a tape: at 1200h, OK on row 10 (display codes 0F 0B) and a loop
const body = [0x21, 0x90, 0xD1, 0x36, 0x0F, 0x23, 0x36, 0x0B, 0x18, 0xFE], h = new Uint8Array(128);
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
  ck('MZ-80K in the 機種 menu, not the MZ-1200 (作者, 2026-12-10)', opts.includes('mz80k:MZ-80K') && !opts.some(o => o.startsWith('mz1200')), opts.join(' '));
  await p.selectOption('#model', 'mz80k'); await p.waitForTimeout(200);
  await p.evaluate(() => document.getElementById('screen').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await p.waitForTimeout(800);
  const s0 = await p.evaluate(() => ({ cls: mz.constructor.name, hz: mz.cpuHz, msg: document.getElementById('msg').hidden ? '' : document.getElementById('msg').textContent,
    scr: mz.screenText().split('\n')[0], name: document.getElementById('mon80kName').textContent, cg: !!mz.cg && mz.cg.length, cgName: document.getElementById('cg80kName').textContent }));
  ck('the MZ-80K core at 2 MHz', s0.cls === 'MZ80K' && s0.hz === 2000000);
  ck('no monitor ROM: the player\'s own monitor starts, nothing to say', /MONITOR MZP-80K/.test(s0.scr) && !s0.msg && /MZP-80K/.test(s0.name), JSON.stringify(s0.scr) + ' ' + s0.msg.slice(0, 60));
  ck('no character ROM: the player\'s own characters (2 KB)', s0.cg === 2048 && /プレイヤーの文字/.test(s0.cgName), s0.cg + ' ' + s0.cgName);
  await p.evaluate(() => { document.getElementById('foldRom').open = true; });
  await p.setInputFiles('#mon80kFile', path.join(tmp, 'TESTMON.ROM')); await p.waitForTimeout(1200);
  const s1 = await p.evaluate(() => ({ hello: Array.from(mz.vram.slice(0, 5)).join(), name: document.getElementById('mon80kName').textContent, msg: document.getElementById('msg').hidden, stored: !!window.MZStore }));
  ck('the monitor ROM read on the ROM card starts the machine', s1.hello === '8,5,12,12,15' && /読み込み済み/.test(s1.name) && s1.msg, s1.hello);
  await p.focus('#screen');
  await p.keyboard.down('Space'); await p.waitForTimeout(150);
  let k = await p.evaluate(() => [mz.keys[9], mz.vram[40]]);
  ck('SPACE -> row 9 bit 1 (seen by the program)', k[0] === 2 && k[1] === 2, k.join());
  await p.keyboard.up('Space'); await p.keyboard.down('ArrowUp'); await p.waitForTimeout(150);
  k = await p.evaluate(() => [mz.keys[9], mz.keys[8], mz.vram[40], mz.vram[41]]);
  ck('↑ -> SHIFT (row 8 bit 0) + ↓ (row 9 bit 2)', k[0] === 4 && k[1] === 1 && k[2] === 4 && k[3] === 1, k.join());
  await p.keyboard.up('ArrowUp'); await p.waitForTimeout(150);
  k = await p.evaluate(() => [mz.keys[9], mz.keys[8]]);
  ck('let go', k[0] === 0 && k[1] === 0, k.join());
  await p.setInputFiles('#file', path.join(tmp, 'OKTEST.mzt')); await p.waitForTimeout(1200);
  if (await p.isVisible('#dlg')) { console.log('dialog: ' + await p.textContent('#dlgText')); await p.click('#dlgBtns button'); }
  const s2 = await p.evaluate(() => ({ ok: [mz.vram[400], mz.vram[401]].join(), pc: mz.cpu.pc, started: mz.started, id: mz.gameId, name: mz.bootName }));
  ck('a tape opened is started by the machine', s2.ok === '15,11' && s2.started && s2.name === 'OKTEST', JSON.stringify(s2));
  // the screen keyboard and the pad (2026-12-10, the author: 80K games move with the digit keys 8 2 4 6, decide with SPACE, Z, X)
  const osk = await p.evaluate(() => {
    const o = document.getElementById('osk'), tabs = [...o.querySelectorAll('.tabs button')].map(b => b.textContent);
    const all = [...o.querySelectorAll('.k')].map(k => k.dataset.n || '');
    const pad = o.querySelector('.pane'), keys = [...pad.querySelectorAll('.k')].map(k => k.dataset.n).filter(Boolean);
    return { tabs: tabs.join(), keys: keys.join(), hasTen: all.some(n => /^テ/.test(n)), hasF: all.includes('F1') };
  });
  ck('screen keyboard: ゲーム / 文字 / 機能, no 実機, no ten-key or F keys', osk.tabs.startsWith('ゲーム,文字,機能') && !osk.tabs.includes('実機') && !osk.hasTen && !osk.hasF, JSON.stringify(osk));
  ck('pad default: SPACE, Z, X, CR, SHIFT', ['SPACE', 'Z', 'X', 'CR', 'SHIFT'].every(n => osk.keys.split(',').includes(n)), osk.keys);
  const dirs = await p.evaluate(() => { const pl = window.mzPadPlan ? window.mzPadPlan() : null; return pl ? JSON.stringify(pl.dir) : ''; });
  ck('the pad\'s directions are the digit keys 8 2 4 6', /"8"/.test(dirs) && /"2"/.test(dirs) && /"4"/.test(dirs) && /"6"/.test(dirs), dirs.slice(0, 120));
  // back to the MZ-2000: its own core and keys
  await p.selectOption('#model', 'mz2000'); await p.waitForTimeout(800);
  await p.focus('#screen'); await p.keyboard.down('Space'); await p.waitForTimeout(150);
  k = await p.evaluate(() => [mz.constructor.name, mz.keys[3], mz.keys[9]]);
  ck('back on the MZ-2000: its core, SPACE = row 3 bit 1', k[0] === 'MZ' && k[1] === 2 && k[2] === 0, k.join());
  await p.keyboard.up('Space');
  // the ROM stays in the browser: reload, choose the MZ-80K again, it starts with the ROM
  //   (a setting saved as the MZ-1200, from before it left the menu: the MZ-80K)
  await p.evaluate(() => { const k = 'mzplayer-settings', v = JSON.parse(localStorage.getItem(k) || '{}'); v.model = 'mz1200'; localStorage.setItem(k, JSON.stringify(v)); });
  await p.reload(); await p.waitForTimeout(800);
  ck('a saved MZ-1200 setting comes back as the MZ-80K', await p.evaluate(() => document.getElementById('model').value === 'mz80k'));
  await p.evaluate(() => document.getElementById('screen').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await p.waitForTimeout(800);
  const s3 = await p.evaluate(() => ({ m: mz.model, hello: Array.from(mz.vram.slice(0, 5)).join() }));
  ck('after a reload: the MZ-80K starts from the kept ROM', s3.m === 'mz80k' && s3.hello === '8,5,12,12,15', JSON.stringify(s3));
  ck('no script errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  console.log(res.every(x => x) ? 'mz80k ui: all ok' : 'mz80k ui: FAILED');
  process.exit(res.every(x => x) ? 0 : 1);
});
