// osk_keys_test.js -- the screen keyboard's "文字" and "テンキー" (was "機能" until 2026-12-12) faces (2026-12-01), phone width, headless Chrome + BASIC
//   (2K BASIC; MZ_BASIC=rom/BASIC.mzt for MZ-1Z001): rows of 10 keys at most, the keys that were missing are there, every letter key has its kana,
//   カナ and GRPH are taps (A -> チ / graphic, again -> A; the button does not stay lit), SHIFT: a tap for one key, held
//   for every key meanwhile; F turns the digits into F1-F10 for one key; DEL in the top row, TAB beside SPACE,
//   the ten-key is placed as on the real MZ-2000 (ENT = CR, two rows high), and the ten-key and TAB reach the MZ.  Saves /tmp/osk_keys.png and /tmp/osk_fn.png.
//   node test/osk_keys_test.js   (needs basic2k/out/2KBASIC.mzt)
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
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForTimeout(800);
  await p.setInputFiles('#file', [basic]);
  await p.waitForTimeout(500);
  if (await p.isVisible('#dlg')) { await p.click('#dlgBtns button'); await p.waitForTimeout(300); }
  { const sc = await p.$('#screen'); await sc.scrollIntoViewIfNeeded(); const bb = await sc.boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  const txt = () => p.evaluate(() => Array.from(window.mz.txt.slice(0, 1000)));
  let ok = false;
  for (let i = 0; i < 120 && !ok; i++) { await p.waitForTimeout(500); const t = await txt(); ok = String.fromCharCode(...t.map(c => c >= 32 && c < 127 ? c : 32)).includes('Ready'); }
  if (!ok) { console.log('BASIC did not start'); await b.close(); srv.close(); process.exit(1); }
  await p.click('#oskBtn'); await p.waitForTimeout(300);
  const tab = async name => { await p.evaluate(n => { for (const t of document.querySelectorAll('#osk .tabs button')) if (t.textContent === n) t.click(); }, name); await p.waitForTimeout(150); };
  // a key of the face that is shown, by its name (data-n)
  const keyBox = n => p.evaluate(n => { for (const k of document.querySelectorAll('#osk .pane.show .k')) if (k.dataset.n === n) { const r = k.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width }; } return null; }, n);
  const touch = async (n, ms = 80) => { const k = await keyBox(n); await p.mouse.move(k.x, k.y); await p.mouse.down(); await p.waitForTimeout(ms); await p.mouse.up(); await p.waitForTimeout(150); };
  async function typed(fn) {
    const before = await txt(); await fn(); await p.waitForTimeout(250);
    const after = await txt(); let got = null; for (let i = 0; i < 1000; i++) if (after[i] !== before[i]) { got = after[i]; break; }
    await p.keyboard.press('Backspace'); await p.waitForTimeout(250); return got;
  }
  const hex = v => v === null ? 'none' : v.toString(16).toUpperCase().padStart(2, '0') + 'h';
  const res = [];
  const check = (name, cond, info) => { res.push(cond); console.log((cond ? 'ok  ' : 'NG  ') + name + (info ? ' (' + info + ')' : '')); };
  const tabs = await p.evaluate(() => Array.from(document.querySelectorAll('#osk .tabs button')).map(t => t.textContent).filter(t => !/編集/.test(t)));
  check('tabs ゲーム / 実機 / 文字 / テンキー', tabs.slice(0, 4).join('/') === 'ゲーム/実機/文字/テンキー', tabs.join('/'));
  // ゲーム (標準: BASIC has no author's keys): SHIFT in the last row (BREAK is not there), held only while touched
  await tab('ゲーム');
  const std = await p.evaluate(() => Array.from(document.querySelectorAll('#osk .pane.show .side .k')).map(k => k.dataset.n).filter(Boolean));
  check('ゲーム: 標準 has SHIFT, no BREAK', std.includes('SHIFT') && !std.includes('BREAK'), std.join(' '));
  { const k = await keyBox('SHIFT'); await p.mouse.move(k.x, k.y); await p.mouse.down(); await p.waitForTimeout(150);
    const held = await p.evaluate(() => window.mz.keys[11] & 4); await p.mouse.up(); await p.waitForTimeout(150);
    const after = await p.evaluate(() => window.mz.keys[11] & 4);
    check('ゲーム: SHIFT is down while touched and up after', held && !after); }
  // 文字
  await tab('文字');
  const rows = await p.evaluate(() => Array.from(document.querySelectorAll('#osk .pane.show .line')).map(l => l.querySelectorAll('.k').length));
  check('文字: 10 keys a row at most', Math.max(...rows) <= 10, rows.join(' '));
  const a = await keyBox('A');
  check('文字: a key is 32 px wide or more', a.w >= 32, a.w.toFixed(1) + ' px');
  const noKana = await p.evaluate(() => Array.from(document.querySelectorAll('#osk .pane.show .k')).filter(k => /^[A-Z0-9]$/.test(k.dataset.n) && !k.querySelector('.kn')).map(k => k.dataset.n));
  check('文字: every letter and digit has its kana', !noKana.length, noKana.join(''));
  await p.screenshot({ path: '/tmp/osk_keys.png', fullPage: false, clip: await p.evaluate(() => { const r = document.getElementById('osk').getBoundingClientRect(); return { x: 0, y: r.y + scrollY, width: 390, height: r.height }; }) });
  check('文字: A', (await typed(() => touch('A'))) === 0x41);
  const kana = await typed(async () => { await touch('カナ'); await touch('A'); });
  const kanaLit = await p.evaluate(() => { for (const k of document.querySelectorAll('#osk .pane.show .k')) if (k.dataset.n === 'カナ') return k.classList.contains('on'); });
  check('文字: カナ then A = チ (C1h)', kana === 0xC1, hex(kana));
  check('文字: the カナ button is not lit after', !kanaLit);
  check('文字: A is still チ (the MZ keeps カナ on)', (await typed(() => touch('A'))) === 0xC1);
  check('文字: カナ again, then A = A', (await typed(async () => { await touch('カナ'); await touch('A'); })) === 0x41);
  const gr = await typed(async () => { await touch('GRPH'); await touch('A'); });
  check('文字: GRPH then A = a graphic character', gr !== null && gr !== 0x41 && gr !== 0xC1, hex(gr));
  await touch('GRPH');
  check('文字: GRPH again, then A = A', (await typed(() => touch('A'))) === 0x41);
  const sh = await typed(async () => { await touch('SHIFT'); await touch('A'); });
  check('文字: SHIFT then A = a (61h)', sh === 0x61, hex(sh));
  check('文字: SHIFT was let go after one key', (await typed(() => touch('A'))) === 0x41);
  check('文字: a long press of カナ is still one tap', (await typed(async () => { await touch('カナ', 600); await touch('A'); })) === 0xC1);
  await touch('カナ');
  // the top row (2026-12-02): TAB, the arrows, CLR, BREAK; SHIFT + CLR clears the screen, SHIFT + BREAK breaks
  const top = await p.evaluate(() => Array.from(document.querySelector('#osk .pane.show .line').querySelectorAll('.k')).map(k => k.dataset.n));
  check('文字: the top row is F ↑ ↓ ← → CLR DEL BREAK', top.join(' ') === 'Fn ↑ ↓ ← → CLR DEL BREAK', top.join(' '));
  const bottom = await p.evaluate(() => { const l = document.querySelectorAll('#osk .pane.show .line'); return Array.from(l[l.length - 1].querySelectorAll('.k')).map(k => k.dataset.n); });
  check('文字: the bottom row is SHIFT カナ GRPH TAB SPACE CR', bottom.join(' ') === 'SHIFT カナ GRPH TAB SPACE CR', bottom.join(' '));
  // SHIFT held (another finger: a second pointer) stays down for every key meanwhile, and goes up when let go (2026-12-02)
  { const ptr = (type, id) => p.evaluate(([type, id]) => { for (const k of document.querySelectorAll('#osk .pane.show .k')) if (k.dataset.n === 'SHIFT') { const r = k.getBoundingClientRect();
      k.dispatchEvent(new PointerEvent(type, { pointerId: id, bubbles: true, cancelable: true, clientX: r.x + 5, clientY: r.y + 5, pointerType: 'touch' })); } }, [type, id]);
    await ptr('pointerdown', 7); await p.waitForTimeout(100);
    const a1 = await typed(() => touch('A')), a2 = await typed(() => touch('A'));
    const down = await p.evaluate(() => !!(window.mz.keys[11] & 4));
    await ptr('pointerup', 7); await p.waitForTimeout(150);
    const a3 = await typed(() => touch('A'));
    check('文字: SHIFT held: A A = a a, still down; let go: A', a1 === 0x61 && a2 === 0x61 && down && a3 === 0x41, [a1, a2, a3].map(hex).join(' ') + (down ? ' down' : ' up')); }
  // F: the digits' row becomes F1-F10 (with what each types small, the 2K BASICs' texts) until one is pressed
  { await touch('Fn');
    const shown = await p.evaluate(() => { const f = document.querySelector('#osk .pane.show .frow'), d = document.querySelector('#osk .pane.show .drow'); return [getComputedStyle(f).display !== 'none', getComputedStyle(d).display === 'none', Array.from(f.querySelectorAll('small')).map(x => x.textContent.trim()).join('|')]; });
    check('文字: F shows F1-F10 in place of the digits', shown[0] && shown[1], 'labels: ' + shown[2]);
    await touch('F3'); await p.waitForTimeout(300);
    const t = String.fromCharCode(...(await txt()).map(c => c >= 32 && c < 127 ? c : 32));
    const back = await p.evaluate(() => getComputedStyle(document.querySelector('#osk .pane.show .drow')).display !== 'none');
    check('文字: F then F3 types CONSOLE, the digits come back', /CONSOLE/.test(t) && back, back ? 'digits back' : 'F row still');
    await touch('CR'); await p.waitForTimeout(400); }
  { await touch('SHIFT'); await touch('CLR'); await p.waitForTimeout(300);
    const t = await txt(); check('文字: SHIFT then CLR clears the screen', t.filter(c => c && c !== 0x20 && c !== 0x1F).length === 0); }
  { const ent = async () => { await p.keyboard.down('Enter'); await p.waitForTimeout(120); await p.keyboard.up('Enter'); await p.waitForTimeout(300); };
    await p.keyboard.type('10 GOTO 10', { delay: 90 }); await ent(); await p.keyboard.type('RUN', { delay: 90 }); await ent(); await p.waitForTimeout(600);
    await touch('SHIFT'); await touch('BREAK', 200); await p.waitForTimeout(600);
    const t = String.fromCharCode(...(await txt()).map(c => c >= 32 && c < 127 ? c : 32));
    check('文字: SHIFT then BREAK stops RUN (Break)', /Break/.test(t), t.replace(/ +/g, ' ').slice(0, 200)); }
  // テンキー (2026-12-12: the ten-key alone; the F keys, TAB, SFT LOCK, CLR, BREAK and the arrows are on 文字)
  await tab('テンキー');
  const names = await p.evaluate(() => Array.from(document.querySelectorAll('#osk .pane.show .k')).map(k => k.dataset.n).filter(Boolean));
  const need = ['テ0', 'テ1', 'テ2', 'テ3', 'テ4', 'テ5', 'テ6', 'テ7', 'テ8', 'テ9', 'テ00', 'テ.', 'テ+', 'テ-', 'CR'];
  const miss = need.filter(n => !names.includes(n)), extra = names.filter(n => !need.includes(n));
  check('テンキー: the whole ten-key and nothing else', !miss.length && !extra.length, miss.join(' ') + ' / ' + extra.join(' '));
  await p.screenshot({ path: '/tmp/osk_fn.png', clip: await p.evaluate(() => { const r = document.getElementById('osk').getBoundingClientRect(); return { x: 0, y: r.y + scrollY, width: 390, height: r.height }; }) });
  check('テンキー: テ7 = 7', (await typed(() => touch('テ7'))) === 0x37);
  // the ten-key as on the real MZ-2000: 7 8 9 + / 4 5 6 - / 1 2 3 ENT / 0 00 . ENT (ENT = CR, two rows high)
  const pos = await p.evaluate(() => { const o = {}; for (const k of document.querySelectorAll('#osk .pane.show .tgrid .k')) { const r = k.getBoundingClientRect(); o[k.textContent] = [Math.round(r.x), Math.round(r.y), Math.round(r.height), k.dataset.n]; } return o; });
  const col = n => pos[n][0], row = n => pos[n][1];
  check('テンキー: ten-key places', col('7') === col('4') && col('4') === col('1') && col('1') === col('0') && col('8') === col('00') && col('9') === col('.') && col('+') === col('-') && col('-') === col('ENT')
    && row('7') === row('+') && row('4') === row('-') && row('1') === row('ENT') && row('0') === row('00') && row('00') === row('.'), JSON.stringify(pos));
  check('テンキー: ENT is CR and two rows high', pos.ENT[3] === 'CR' && pos.ENT[2] > pos['3'][2] * 1.8, 'height ' + pos.ENT[2] + ' / ' + pos['3'][2]);
  // each key of テンキー presses its own MZ key (row / bit) while held
  const wrong = [];
  for (const n of need) {
    const k = await keyBox(n); await p.mouse.move(k.x, k.y); await p.mouse.down(); await p.waitForTimeout(60);
    const got = await p.evaluate(n => { const m = window.mz; for (let r = 0; r < 12; r++) for (let bit = 0; bit < 8; bit++) if (m.keys[r] & (1 << bit) && window.MZKEYS.NAMES[r][bit] === n) return true; return false; }, n);
    await p.mouse.up(); await p.waitForTimeout(80);
    if (!got) wrong.push(n);
  }
  check('テンキー: every key presses its MZ key', !wrong.length, wrong.join(' '));
  console.log(res.every(x => x) ? 'OSK KEYS OK' : 'OSK KEYS NG', 'errors:', errs.length ? errs.join(' | ') : 'none');
  await b.close(); srv.close();
});
