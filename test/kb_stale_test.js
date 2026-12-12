// kb_stale_test.js -- GRPH and カナ on the PC keyboard (2026-12-01), in headless Chrome with BASIC (2K BASIC; MZ_BASIC=rom/BASIC.mzt for MZ-1Z001):
//   Japanese keyboard: Alt = GRPH, カタカナひらがな (a tap: no keyup) / 無変換 / 変換 = カナ, Ctrl does nothing.
//   English keyboard: left Alt = GRPH, right Alt = カナ.  Each case presses the key, types A and reads what the MZ put
//   on the screen (A = 41h; カナ and GRPH make other codes), then presses the key again to go back.
//   node test/kb_stale_test.js   (needs basic2k/out/2KBASIC.mzt)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
// 2K BASIC (built in CI by tools/ci_basic_out.js) reads the keys as MZ-1Z001 does; MZ_BASIC=rom/BASIC.mzt for the real one
const basic = path.resolve(__dirname, '..', process.env.MZ_BASIC || 'basic2k/out/2KBASIC.mzt');
if (!fs.existsSync(basic)) { console.log('no ' + basic + ' (node tools/ci_basic_out.js makes it)'); process.exit(1); }
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1100, height: 1400 } });
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForTimeout(800);
  if (!(await p.evaluate(() => document.getElementById('foldSet').open))) await p.click('#foldSet summary'); await p.evaluate(() => { document.getElementById('setInput').open = true; });
  await p.setInputFiles('#file', [basic]);
  await p.waitForTimeout(500);
  if (await p.isVisible('#dlg')) { await p.click('#dlgBtns button'); await p.waitForTimeout(300); }
  { const sc = await p.$('#screen'); await sc.scrollIntoViewIfNeeded(); const bb = await sc.boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  const txt = () => p.evaluate(() => Array.from(window.mz.txt.slice(0, 1000)));
  let ok = false;
  for (let i = 0; i < 120 && !ok; i++) { await p.waitForTimeout(500); const t = await txt(); ok = String.fromCharCode(...t.map(c => c >= 32 && c < 127 ? c : 32)).includes('Ready'); }
  if (!ok) { console.log('BASIC did not start'); await b.close(); srv.close(); process.exit(1); }
  // a key event the page sees (playwright has no カタカナひらがな / 変換 keys)
  const ev = (type, code, key) => p.evaluate(([type, code, key]) => window.dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true })), [type, code, key]);
  const tap = async code => { await ev('keydown', code, code); await p.waitForTimeout(60); await ev('keyup', code, code); };
  // type A, return the code the MZ wrote, then DEL it
  async function typeA() {
    const before = await txt();
    await p.keyboard.press('KeyA'); await p.waitForTimeout(250);
    const after = await txt();
    let got = null; for (let i = 0; i < 1000; i++) if (after[i] !== before[i]) { got = after[i]; break; }
    await p.keyboard.press('Backspace'); await p.waitForTimeout(250);
    return got;
  }
  // a keyup that never came (Alt-Tab, Cmd on a Mac): the next real key event shows the modifiers as they are
  const keysRow = () => p.evaluate(() => Array.from(window.mz.keys));
  const res = [];
  const check = (name, cond, info) => { res.push(cond); console.log((cond ? 'ok  ' : 'NG  ') + name + (info ? ' (' + info + ')' : '')); };
  for (const kb of ['jis', 'us']) {
    await p.selectOption('#kb', kb);
    await ev('keydown', 'ShiftLeft', 'Shift'); await p.waitForTimeout(150);
    check(kb + ': SHIFT is down (a made-up keydown)', ((await keysRow())[11] & 4) !== 0);
    await p.keyboard.press('KeyB'); await p.waitForTimeout(300);   // a real key, no Shift held: SHIFT's keyup was lost
    check(kb + ': a real key event without Shift lets the lost SHIFT go', ((await keysRow())[11] & 4) === 0);
    await ev('keydown', 'AltLeft', 'Alt'); await p.waitForTimeout(150);
    check(kb + ': GRPH is down (a made-up keydown)', ((await keysRow())[11] & 1) !== 0);
    await p.keyboard.press('KeyB'); await p.waitForTimeout(300);
    check(kb + ': a real key event without Alt lets the lost GRPH go', ((await keysRow())[11] & 1) === 0);
    await ev('keydown', 'ArrowLeft', 'ArrowLeft'); await p.waitForTimeout(150);
    check(kb + ': ← is down (a made-up keydown)', ((await keysRow())[3] & 0x20) !== 0);
    await p.keyboard.down('Meta'); await p.waitForTimeout(300); await p.keyboard.up('Meta'); await p.waitForTimeout(300);
    check(kb + ': Cmd (Meta) held lets every key go', (await keysRow()).every(v => !v));
    // the real thing still works: Shift held really, A typed
    await p.keyboard.down('ShiftLeft'); await p.waitForTimeout(100);
    const held = ((await keysRow())[11] & 4) !== 0; await p.keyboard.press('KeyA'); await p.waitForTimeout(200);
    const still = ((await keysRow())[11] & 4) !== 0; await p.keyboard.up('ShiftLeft'); await p.waitForTimeout(300);
    check(kb + ': a really held Shift stays down while another key goes', held && still && ((await keysRow())[11] & 4) === 0);
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await p.evaluate(() => { delete document.hidden; });
  }
  console.log(res.every(x => x) ? 'STALE KEYS OK' : 'STALE KEYS NG', 'errors:', errs.length ? errs.join(' | ') : 'none');
  await b.close(); srv.close();
});
