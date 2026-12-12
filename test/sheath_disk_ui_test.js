// sheath_disk_ui_test.js -- an S-OS disk opened in the page (2026-12-01): a plain .2D image of the S-OS disk (no IPL boot
//   record of its own in this test: made from the S-OS disk's records with record 16 = the IPL's record 0 spoilt) asks
//   "SHEATH で開く"; SHEATH then lists it (DIR) and L / J run a game from it.  The S-OS boot disk itself and an MZ game
//   disk are not asked about.   node test/sheath_disk_ui_test.js   (testsw/MZ-2000_S-OS_SWORD_J1300.d88)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const R = path.join(__dirname, '..'), root = R + '/web', SOS = R + '/testsw/MZ-2000_S-OS_SWORD_J1300.d88';
if (!fs.existsSync(SOS)) { console.log('skipped (no S-OS disk)'); process.exit(0); }
const { MZ } = require('../web/js/mz.js');
let bad = 0; const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!c) bad++; };
// the .2D: the S-OS records as they are, with the boot header entry (record 16, entry 0) made not bootable (as an X1 disk)
const m = new MZ({ seed: 1 }); m.fdc.insert(0, fs.readFileSync(SOS), 'a');
const raw = new Uint8Array(327680), dk = m.fdc.disks[0];
for (let t = 0; t < 80; t++) for (let r = 0; r < 16; r++) { const x = dk.sectors(t >> 1, t & 1).find(q => q.r === r + 1); if (x) raw.set(x.data.subarray(0, 256), (t * 16 + r) * 256); }
raw[16 * 256 + 1] = 0x00;   // the inverted "IPLPRO" of the boot header: no longer an IPL record (a deleted entry for S-OS)
raw[16 * 256] = 0x00;
fs.mkdirSync('/tmp/sdu', { recursive: true }); fs.writeFileSync('/tmp/sdu/SOSDISK.2D', raw);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = async () => { const ctx = await b.newContext({ viewport: { width: 1100, height: 1400 } }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e))); await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(800); return { ctx, p }; };
  const dlg = p => p.evaluate(() => document.getElementById('dlg').hidden ? '' : document.getElementById('dlgText').textContent);
  const scr = p => p.evaluate(() => { const w = mz.e8 & 0x20 ? 80 : 40; let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < w; c++) { const ch = mz.txt[r * w + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ' '; } t += l.trimEnd() + '\n'; } return t; });
  let { ctx, p } = await page();
  await p.setInputFiles('#file', '/tmp/sdu/SOSDISK.2D'); await p.waitForTimeout(600);
  const d = await dlg(p);
  ok('.2D S-OS disk: asks to open it in SHEATH', /S-OS のディスク/.test(d) && /SHEATH/.test(d), d.slice(0, 50));
  await p.click('#dlgBtns button:text-is("SHEATH で開く")'); await p.waitForTimeout(1500);
  let s = await scr(p);
  ok('SHEATH lists the disk', /Clusters Free|Invader game/.test(s) && /#/.test(s) && await p.evaluate(() => !!mz.sos), s.trim().split('\n').slice(-2).join(' | '));
  await p.locator('#screen').focus().catch(() => {});
  for (const k of 'L MIS COMMANDER') { const code = k === ' ' ? 'Space' : 'Key' + k; await p.keyboard.down(code); await p.waitForTimeout(60); await p.keyboard.up(code); await p.waitForTimeout(60); }
  await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
  for (const k of ['KeyJ', 'Space', 'KeyB', 'Digit0', 'Digit0', 'Digit0', 'Enter']) { await p.keyboard.down(k); await p.waitForTimeout(60); await p.keyboard.up(k); await p.waitForTimeout(60); }
  await p.waitForTimeout(2500); s = await scr(p);
  ok('L MIS COMMANDER, J B000: the game', /boya/.test(s) && /Strike ANY key/.test(s), s.trim().split('\n').slice(-1)[0]);
  await ctx.close();
  ({ ctx, p } = await page());
  await p.setInputFiles('#file', SOS); await p.waitForTimeout(600);
  ok('the S-OS boot disk: not asked (it boots the real S-OS)', !(await dlg(p)));
  await p.setInputFiles('#file', R + '/test/disks/LIEBEL.d88'); await p.waitForTimeout(600);
  ok('an MZ game disk: not asked', !(await dlg(p)));
  await ctx.close();
  ok('no errors', !errs.length, errs.join(' | '));
  console.log(bad ? bad + ' FAILED' : 'SHEATH DISK UI OK');
  await b.close(); srv.close();
});
