// ext_ui_test.js -- the expansion devices in the page (2026-12-01): the printer box + BASIC's PRINT/P shows the text,
//   the MZ-1R12 (load an image, '/' held at power on boots it, what a program writes is kept after a reload), the
//   kanji ROM rows (the board is in at once).  The printer part runs 2K BASIC (MZ_BASIC=rom/BASIC.mzt for MZ-1Z001).
//   node test/ext_ui_test.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const R = path.join(__dirname, '..'), root = R + '/web';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!c) bad++; };
const tmp = '/tmp/ext_ui'; fs.mkdirSync(tmp, { recursive: true });
const img = new Uint8Array(32768).fill(0xff); img.set([0x00, 0x3E, 0x4F, 0x32, 0x00, 0x90, 0x18, 0xFE]); fs.writeFileSync(tmp + '/boot.bin', img);
const kan = new Uint8Array(131072); for (let i = 0; i < kan.length; i++) kan[i] = (i * 7 + 3) & 0xff; fs.writeFileSync(tmp + '/KANJI.ROM', kan);
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1100, height: 1600 } });
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(800);
  const scr = () => p.evaluate(() => { let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < 40; c++) { const ch = mz.txt[r * 40 + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ' '; } if (l.trim()) t += l.trimEnd() + '\n'; } return t; });
  await p.click('#foldExt summary'); await p.waitForTimeout(200);
  ok('starts with nothing attached', !(await p.isChecked('#lptOn')) && !(await p.isChecked('#sramOn')));
  // printer
  const BASIC = path.resolve(R, process.env.MZ_BASIC || 'basic2k/out/2KBASIC.mzt');
  ok('printer: ' + path.relative(R, BASIC) + ' is there', fs.existsSync(BASIC));
  if (fs.existsSync(BASIC)) {
    await p.check('#lptOn');
    await p.setInputFiles('#file', BASIC); await p.waitForTimeout(400);
    await p.mouse.click(500, 300);
    for (let i = 0; i < 60 && !/Ready\n$/.test(await scr()); i++) await p.waitForTimeout(500);
    await p.locator('#screen').focus().catch(() => {});
    for (const k of ['KeyP', 'KeyR', 'KeyI', 'KeyN', 'KeyT', 'Slash', 'KeyP', 'Space', 'Digit1', 'Digit2', 'Enter']) { await p.keyboard.down(k); await p.waitForTimeout(70); await p.keyboard.up(k); await p.waitForTimeout(70); }
    await p.waitForTimeout(1500);
    const out = await p.textContent('#lptOut'), vis = await p.isVisible('#lptOut');
    ok('printer: PRINT/P 12 shows in the page', vis && /^ 12\n/.test(out), JSON.stringify(out) + ' / ' + (await p.textContent('#lptCount')));
    ok('printer: BASIC back to Ready', /PRINT\/P 12\nReady\n$/.test(await scr()));
  }
  // MZ-1R12: load an image (ticks the box), '/' held at power on
  await p.setInputFiles('#sramFile', tmp + '/boot.bin'); await p.waitForTimeout(500);
  ok('MZ-1R12: image loaded, box ticked', await p.isChecked('#sramOn') && /00h/.test(await p.textContent('#sramState')), await p.textContent('#sramState'));
  await p.click('#sramBoot'); await p.waitForTimeout(2000);
  let st = await p.evaluate(() => ({ ipl: mz.iplMode, v: mz.ram[0x9000], from: mz.bootInfo && mz.bootInfo.from }));
  ok("MZ-1R12: ここから起動 boots it", !st.ipl && st.v === 0x4F && st.from === 'sram', JSON.stringify(st));
  // a program writes to it; kept after a reload
  await p.evaluate(() => { mz.outp(0xF8, 0x10); mz.outp(0xF9, 0x00); mz.outp(0xFA, 0xA5); }); await p.waitForTimeout(1600);
  await p.reload(); await p.waitForTimeout(1000);
  st = await p.evaluate(async () => { const s = await window.MZStore.get('ext:sram'); return { kept: s && s[0x1000], box: document.getElementById('sramOn').checked }; });
  ok('MZ-1R12: what a program wrote is kept, box still ticked', st.kept === 0xA5 && st.box, JSON.stringify(st));
  // kanji ROM
  await p.click('#foldRom summary'); await p.waitForTimeout(200);
  await p.setInputFiles('#kanjiFile', tmp + '/KANJI.ROM'); await p.waitForTimeout(500);
  await p.mouse.click(500, 300); await p.waitForTimeout(800);
  st = await p.evaluate(() => { mz.outp(0xBA, 1); mz.outp(0xB8, 5); mz.outp(0xB9, 0); return { name: document.getElementById('kanjiName').textContent, v: mz.inp(0xB8) }; });
  ok('kanji ROM: row says 128 KB, the board answers', /128 KB/.test(st.name) && st.v === ((10 * 7 + 3) & 0xff), JSON.stringify(st));
  await p.click('#kanjiDel'); await p.waitForTimeout(200);
  ok('kanji ROM: 消す takes the board out', (await p.evaluate(() => mz.inp(0xB8))) === 0xff);
  ok('no errors', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' FAILED' : 'EXT UI OK');
  await b.close(); srv.close();
});
