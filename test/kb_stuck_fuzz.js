// kb_stuck_fuzz.js -- GRPH and カナ on the PC keyboard (2026-12-01), in headless Chrome with BASIC (2K BASIC; MZ_BASIC=rom/BASIC.mzt for MZ-1Z001):
//   Japanese keyboard: Alt = GRPH, カタカナひらがな (a tap: no keyup) / 無変換 / 変換 = カナ, Ctrl does nothing.
//   English keyboard: left Alt = GRPH, right Alt = カナ.  Each case presses the key, types A and reads what the MZ put
//   on the screen (A = 41h; カナ and GRPH make other codes), then presses the key again to go back.
//   node test/kb_stuck_fuzz.js   (needs basic2k/out/2KBASIC.mzt)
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
  // random legal key sequences (down, repeats, up in any order; Shift and arrows together) -> after every key is up, nothing may stay down
  const codes = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyZ', 'KeyX', 'KeyA', 'Digit1', 'Digit2', 'Quote', 'Semicolon', 'ShiftLeft', 'ShiftRight', 'Enter', 'Backspace', 'AltLeft', 'AltRight'];
  const keyOf = c => ({ Space: ' ', Digit1: '1', Digit2: '2', Quote: "'", Semicolon: ';', KeyZ: 'z', KeyX: 'x', KeyA: 'a', Enter: 'Enter', Backspace: 'Backspace' }[c] || c);
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  let bad = 0;
  for (const cfg of [{ kb: 'jis', arrowNum: false }, { kb: 'jis', arrowNum: true }, { kb: 'us', arrowNum: false }]) {
    await p.selectOption('#kb', cfg.kb); await p.evaluate(a => { const c = document.getElementById('arrowNum'); if (c.checked !== a) c.click(); }, cfg.arrowNum);
    for (let round = 0; round < 12; round++) {
      const down = new Set(); const log = [];
      for (let i = 0; i < 40; i++) {
        const c = codes[Math.floor(rnd() * codes.length)], r = rnd();
        let type = null;
        if (!down.has(c)) { type = 'keydown'; down.add(c); }
        else if (r < 0.25) type = 'repeat'; else { type = 'keyup'; down.delete(c); }
        log.push(type + ' ' + c);
        await p.evaluate(([t, c, k]) => window.dispatchEvent(new KeyboardEvent(t === 'repeat' ? 'keydown' : t, { code: c, key: k, repeat: t === 'repeat', shiftKey: false, bubbles: true, cancelable: true })), [type, c, keyOf(c)]);
        if (rnd() < 0.5) await p.waitForTimeout(Math.floor(rnd() * 60));
      }
      for (const c of [...down]) await p.evaluate(([c, k]) => window.dispatchEvent(new KeyboardEvent('keyup', { code: c, key: k, bubbles: true, cancelable: true })), [c, keyOf(c)]);
      await p.waitForTimeout(3000);
      const keys = await p.evaluate(() => Array.from(window.mz.keys));
      if (keys.some(v => v)) { bad++; console.log('STATE', JSON.stringify(await p.evaluate(() => [...window.__kd.entries()].map(([k, e]) => [k, e.down, e.seen, !!e.q, e.c ? 'c' + e.c : 'k' + e.k, e.tap]))), 'cpu.t', await p.evaluate(() => window.mz.cpu.t), 'then', await (async () => { await p.waitForTimeout(300); return p.evaluate(() => [window.mz.cpu.t, window.mz.cpu.pc, document.hidden, document.activeElement && document.activeElement.tagName]); })()); console.log('STUCK', JSON.stringify(cfg), 'keys', keys.map((v, i) => v ? i + ':' + v : '').filter(Boolean).join(' '), '\n   ' + log.slice(-14).join(', ')); }
    }
  }
  console.log(bad ? 'KEYS STUCK in ' + bad + ' rounds' : 'NO STUCK KEYS', 'errors:', errs.length ? errs.join(' | ') : 'none');
  await b.close(); srv.close();
});
