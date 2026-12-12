// basic_note_k_test.js -- a BASIC program tape (mode 2) opened on the MZ-80K / MZ-700 (2026-12-12): these machines have
//   no IPL and no BASIC of the player's own, so the note names the machine and its own BASIC (SP-5030 / 1Z-013B) and
//   says nothing of the IPL's "File mode error"; on the MZ-2000 the note is as before.  SHOTS=dir saves phone shots.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = process.env.WEB || path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const res = []; const ck = (name, ok, info) => { res.push(ok); console.log((ok ? 'ok   ' : 'FAIL ') + name + (info !== undefined ? '  ' + info : '')); };

// a BASIC program tape: mode 2, at 1000h (not 2K BASIC's 545Ch / 655Ch, nor SB-5520's 515Ch)
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'basnote-'));
const body = [0x08, 0x00, 0x0A, 0x00, 0x91, 0x00, 0x00, 0x00], h = new Uint8Array(128);
h[0] = 2; 'BASPROG\r'.split('').forEach((c, i) => { h[1 + i] = c.charCodeAt(0); });
h[0x12] = body.length; h[0x14] = 0x00; h[0x15] = 0x10;
fs.writeFileSync(path.join(tmp, 'BASPROG.mzt'), Buffer.concat([Buffer.from(h), Buffer.from(body)]));

process.on('unhandledRejection', e => { console.log('FAIL ' + e); process.exit(1); });
srv.listen(0, async () => {
  const port = srv.address().port, errs = [], shots = process.env.SHOTS;
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const p = await b.newPage(shots ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 900 } });
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(800);
  const note = async model => {
    await p.evaluate(m => { const s = document.getElementById('model'); s.value = m; s.dispatchEvent(new Event('change', { bubbles: true })); }, model); await p.waitForTimeout(300);
    await p.setInputFiles('#file', path.join(tmp, 'BASPROG.mzt')); await p.waitForTimeout(800);
    const r = await p.evaluate(() => ({ shown: !document.getElementById('dlg').hidden, text: document.getElementById('dlgText').textContent }));
    if (shots) await p.screenshot({ path: path.join(shots, 'basic_note_' + model + '.png') });
    await p.evaluate(() => { const bs = document.querySelectorAll('#dlgBtns button'); bs[bs.length - 1].click(); });
    await p.waitForTimeout(200);
    return r;
  };
  let r = await note('mz80k');
  ck('MZ-80K: the note is shown', r.shown);
  ck('MZ-80K: names the MZ-80K and its BASIC, no IPL / File mode error', /MZ-80K には BASIC が入っていない/.test(r.text) && /SP-5030/.test(r.text) && !/IPL|File mode error|MZ-2000|MZ-80B/.test(r.text), r.text);
  r = await note('mz700');
  ck('MZ-700: names the MZ-700 and its BASIC, no IPL / File mode error', r.shown && /MZ-700 には BASIC が入っていない/.test(r.text) && /1Z-013B/.test(r.text) && !/IPL|File mode error|SP-5030|MZ-2000/.test(r.text), r.text);
  r = await note('mz2000');
  ck('MZ-2000: the note as before (IPL, File mode error)', r.shown && /File mode error/.test(r.text) && /MZ-1Z001/.test(r.text), r.text.slice(0, 60));
  ck('no page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  const bad = res.filter(x => !x).length;
  console.log(bad ? bad + ' FAILED' : 'all ' + res.length + ' ok'); process.exit(bad ? 1 : 0);
});
