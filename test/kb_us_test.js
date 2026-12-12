// kb_us_test.js -- the English (US) keyboard setting, in headless Chrome: start BASIC (2K BASIC; MZ_BASIC=rom/BASIC.mzt for MZ-1Z001) from the tape, type
//   a line of every digit and symbol with the US keyboard, and see that the MZ echoes the same characters.
//   node test/kb_us_test.js   (needs basic2k/out/2KBASIC.mzt; Chrome's keyboard in playwright is a US one)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
// 2K BASIC (built in CI by tools/ci_basic_out.js) reads the keys as MZ-1Z001 does; MZ_BASIC=rom/BASIC.mzt for the real one
const basic = path.resolve(__dirname, '..', process.env.MZ_BASIC || 'basic2k/out/2KBASIC.mzt');
if (!fs.existsSync(basic)) { console.log('no ' + basic + ' (node tools/ci_basic_out.js makes it)'); process.exit(1); }
const KD = +(process.env.KB_DELAY || 90);
const SYMS = '0123456789 !"#$%&\'()*+,-./:;<=>?@[\\]^_`{|}~';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1100, height: 1400 } });
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForTimeout(800);
  if (!(await p.evaluate(() => document.getElementById('foldSet').open))) await p.click('#foldSet summary'); await p.evaluate(() => { document.getElementById('setInput').open = true; });   // 設定 is folded
  await p.selectOption('#kb', 'us');
  await p.setInputFiles('#file', [basic]);
  await p.waitForTimeout(500);
  if (await p.isVisible('#dlg')) { await p.click('#dlgBtns button'); await p.waitForTimeout(300); }
  { const sc = await p.$('#screen'); await sc.scrollIntoViewIfNeeded(); const bb = await sc.boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }   // ▶ クリックで始める
  const screen = () => p.evaluate(() => { const m = window.mz, cols = m.e8 & 0x20 ? 80 : 40; let o = []; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < cols; c++) { const ch = m.txt[r * cols + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ' '; } o.push(l.trimEnd()); } return o; });
  let ok = false;
  for (let i = 0; i < 120 && !ok; i++) { await p.waitForTimeout(500); ok = (await screen()).some(l => l.startsWith('Ready')); }
  if (!ok) { await p.screenshot({ path: '/tmp/kbfail.png' }); console.log('BASIC did not start', JSON.stringify((await screen()).filter(l => l)), await p.evaluate(() => [window.mz.tape.loaded(), window.mz.iplMode, document.getElementById('msg').hidden])); await b.close(); srv.close(); process.exit(1); }
  await p.keyboard.type('print "', { delay: KD });
  await p.keyboard.type(SYMS, { delay: KD });
  await p.keyboard.type('"', { delay: KD });
  await p.keyboard.press('Enter');
  // the line as the MZ echoed it (40 columns: it runs on into the next row).  Typed faster than the MZ takes keys, the
  //   characters wait in line (ui.js) and keep coming for a while: wait until BASIC has run the line (up to 10 s)
  const want = 'PRINT "' + SYMS + '"';
  const echoed = () => p.evaluate(() => { const m = window.mz; let t = ''; for (let i = 0; i < 1000; i++) { const ch = m.txt[i]; t += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ' '; } return t; });
  let raw = '';
  for (let i = 0; i < 50; i++) { await p.waitForTimeout(200); raw = await echoed(); const at = raw.indexOf('PRINT "'); if (at >= 0 && /Ready/.test(raw.slice(at + want.length))) break; }
  const at = raw.indexOf('PRINT "'), got = at < 0 ? '(not found)' : raw.slice(at, at + want.length);
  console.log('typed :', want);
  console.log('shown :', got);
  console.log(got === want ? 'US KEYBOARD OK' : 'US KEYBOARD DIFFERENT (shown ' + JSON.stringify(got) + ')', 'errors:', errs.length ? errs.join(' | ') : 'none');
  await b.close(); srv.close();
});
