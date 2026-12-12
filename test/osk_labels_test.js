// osk_labels_test.js -- the screen keyboard's 文字 face: each key shows what SHIFT makes small (1 !, A a, 8 ( ...);
//   after カナ the kana big and the small kana of SHIFT; カナ again, CR: back; GRPH: the graphic characters (pictures).  SHIFT on:
//   what it makes big; SFT LOCK (2026-12-12): on the 文字 face over SHIFT, lit and the small letters big while the lock is on.  And choosing the MZ-80B makes the
//   monitor green; back to the MZ-2000, the monitor chosen before (2026-12-02, the author)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const ctx = await b.newContext({ viewport: { width: 430, height: 900 }, isMobile: true, hasTouch: true }), p = await ctx.newPage();
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
  await p.click('#b2kBoot2'); await p.waitForTimeout(300); await p.click('.go').catch(() => {}); await p.waitForTimeout(2500);
  await p.click('#oskBtn'); await p.waitForTimeout(400);
  await p.evaluate(() => [...document.querySelectorAll('#osk .tabs button')].find(x => x.textContent === '文字').click()); await p.waitForTimeout(300);
  const lab = () => p.evaluate(() => ['1', 'A', ',', '8', 'E', '['].map(n => document.querySelector('#osk .pane.show .k.ch[data-n="' + CSS.escape(n) + '"]').textContent).join(' '));
  const tap = async n => { const bb = await p.locator('#osk .pane.show .k[data-n="' + n + '"]').first().boundingBox(); await p.mouse.move(bb.x + 5, bb.y + 5); await p.mouse.down(); await p.waitForTimeout(80); await p.mouse.up(); await p.waitForTimeout(400); };
  const NORMAL = '1! Aa ,< 8( Ee [{', KANA = 'ヌ  チ  ネ  ユュ イィ ゜「';
  let l = await lab(); ok(l === NORMAL, '文字: SHIFT\'s characters small: ' + l);
  await tap('カナ'); l = await lab(); ok(l === KANA, 'カナ: the kana: ' + l);
  await tap('A'); await tap('CR'); l = await lab(); ok(l === NORMAL, 'CR: back: ' + l);
  await tap('カナ'); await tap('カナ'); l = await lab(); ok(l === NORMAL, 'カナ twice: back: ' + l);
  await tap('カナ'); await tap('GRPH');
  const g = await p.evaluate(() => ['A', '1', 'H', '/'].map(n => { const k = document.querySelector('#osk .pane.show .k.ch[data-n="' + CSS.escape(n) + '"]'); return [k.querySelectorAll('.gl img').length, k.querySelectorAll('.kn img').length]; }));
  ok(JSON.stringify(g) === '[[1,1],[0,1],[1,1],[1,0]]', 'カナ then GRPH: graphic characters (A both, 1 SHIFT only, H both, / plain only): ' + JSON.stringify(g));
  await p.locator('#osk').screenshot({ path: require('os').tmpdir() + '/osk_grph.png' });
  await tap('GRPH'); l = await lab(); ok(l === NORMAL, 'GRPH again: back: ' + l);
  // SHIFT on the screen (2026-12-12, the author): what it makes big, the plain character small; after the next key, back
  const SHIFTED = '!1 aA <, (8 eE {[', LOCK = '1! aA ,< 8( eE [{', LOCKSH = '!1 Aa <, (8 Ee {[';
  await tap('SHIFT'); l = await lab(); ok(l === SHIFTED, 'SHIFT tapped: SHIFT\'s characters big: ' + l);
  await tap('A'); l = await lab(); ok(l === NORMAL, 'SHIFT + A: back: ' + l);
  { const bb = await p.locator('#osk .pane.show .k[data-n="SHIFT"]').first().boundingBox(); await p.mouse.move(bb.x + 5, bb.y + 5); await p.mouse.down(); await p.waitForTimeout(300);
    const held = await lab(); await p.mouse.up(); await p.waitForTimeout(300); const after = await lab();
    ok(held === SHIFTED && after === SHIFTED, 'SHIFT held: big while held, still on after (a tap): ' + held + ' / ' + after);
    await tap('SHIFT'); ok(await lab() === NORMAL, 'SHIFT tapped again: off'); }
  // SFT LOCK on the 文字 face: at the left of the signs' row, over SHIFT; lit and the letters the other way while the BASIC's lock is on
  const pos = await p.evaluate(() => { const r = n => document.querySelector('#osk .pane.show .k[data-n="' + n + '"]').getBoundingClientRect(); const s = r('SFT LOCK'), m = r('-'), h = r('SHIFT');
    return { left: s.right <= m.left + 1 && Math.abs(s.top - m.top) < 2, over: s.bottom <= h.top + 1 && s.left < h.right && h.left < s.right }; });
  ok(pos.left && pos.over, '文字: SFT LOCK left of - and over SHIFT: ' + JSON.stringify(pos));
  // not lit for the lock (the real keyboard has no lamp): lit only while it waits for the next key, as SHIFT
  const lit = () => p.evaluate(() => getComputedStyle(document.querySelector('#osk .pane.show .k[data-n="SFT LOCK"]')).backgroundColor !== getComputedStyle(document.querySelector('#osk .pane.show .k[data-n="CR"]')).backgroundColor);
  const row = () => p.evaluate(() => { const t = Array.from(mz.txt.slice(0, 2000)); let r = 0; for (let i = 0; i < 25; i++) if (t.slice(i * 40, i * 40 + 40).some(c => c > 32)) r = i; return String.fromCharCode(...t.slice(r * 40, r * 40 + 40).map(c => c >= 32 && c < 127 ? c : 32)).trim(); });
  await tap('SFT LOCK'); l = await lab(); ok(l === LOCK && await lit(), 'SFT LOCK: the small letters big; lit only as held for the next key: ' + l);
  await tap('A'); const typed = await row(); ok(/a$/.test(typed) && !(await lit()) && await lab() === LOCK, 'SFT LOCK + A types a; not lit in the lock (no lamp), letters still the other way: ' + typed);
  await tap('SHIFT'); l = await lab(); ok(l === LOCKSH, 'SFT LOCK + SHIFT: the capital letters and the signs big: ' + l);
  await tap('B'); const typed2 = await row(); ok(/aB$/.test(typed2), 'SFT LOCK + SHIFT + B types B: ' + typed2);
  await tap('CR'); l = await lab(); ok(l === NORMAL && !(await lit()), 'CR: back, not lit: ' + l);
  await tap('SFT LOCK'); await tap('SFT LOCK'); l = await lab(); ok(l === NORMAL && !(await lit()), 'SFT LOCK twice: back: ' + l);
  await tap('SFT LOCK'); await tap('カナ'); l = await lab(); ok(l === KANA && !(await p.evaluate(() => document.getElementById('osk').classList.contains('lockMode'))), 'SFT LOCK then カナ: カナ, the lock not shown (SFT LOCK still held for the next key): ' + l);
  await tap('SFT LOCK');
  await tap('カナ'); await tap('CR');
  // (2026-12-12: the MZ-2000's 機能 face is the ten-key alone now, no SFT LOCK there) the lock stays shown across the faces
  await tap('SFT LOCK');
  await p.evaluate(() => [...document.querySelectorAll('#osk .tabs button')].find(x => x.textContent === 'テンキー').click()); await p.waitForTimeout(200);
  await p.evaluate(() => [...document.querySelectorAll('#osk .tabs button')].find(x => x.textContent === '文字').click()); await p.waitForTimeout(200);
  l = await lab(); ok(l === LOCK, 'SFT LOCK, to テンキー and back: the 文字 face still shows the lock: ' + l);
  await p.locator('#osk').screenshot({ path: require('os').tmpdir() + '/osk_lock.png' });
  await tap('CR');
  // SFT LOCK is pressed as SHIFT (2026-12-12, for Hu-BASIC's CTRL): a tap keeps it down on the MZ until the next key is let go
  { await tap('SFT LOCK'); const down = await p.evaluate(() => mz.keys[11] & 2);
    await tap('A'); await p.waitForTimeout(300); const after = await p.evaluate(() => mz.keys[11] & 2);
    ok(down && !after, 'SFT LOCK tapped: down until the next key is let go: ' + !!down + ' / ' + !!after);
    await tap('CR'); await tap('SFT LOCK'); await p.waitForTimeout(1500); await tap('A'); const t3 = await row();
    ok(/a$/.test(t3), 'SFT LOCK tapped, a wait, A: still locked, types a: ' + t3);
    await tap('CR'); }
  // the monitor follows the machine
  const mon = () => p.evaluate(() => document.getElementById('monitor').value);
  const model = v => p.evaluate(v => { const s = document.getElementById('model'); s.value = v; s.dispatchEvent(new Event('change')); }, v).then(() => p.waitForTimeout(500));
  const m0 = await mon(); await model('mz80b'); const m1 = await mon(); await model('mz2000'); const m2 = await mon();
  ok(m0 === 'color' && m1 === 'green' && m2 === 'color', `the monitor: ${m0} -> MZ-80B ${m1} -> MZ-2000 ${m2}`);
  await model('mz80b'); await p.evaluate(() => { const s = document.getElementById('monitor'); s.value = 'color'; s.dispatchEvent(new Event('change')); });
  await model('mz2000'); ok(await mon() === 'color', 'chosen by hand on the MZ-80B: kept');
  // the MZ-80K is green too (作者, 2026-12-11); back to the MZ-2000 / 700 brings the monitor chosen before
  await model('mz80k'); const k1 = await mon(); await model('mz2000'); const k2 = await mon();
  ok(k1 === 'green' && k2 === 'color', `the monitor: MZ-2000 color -> MZ-80K ${k1} -> MZ-2000 ${k2}`);
  await model('mz700'); await model('mz80k'); const k3 = await mon(); await model('mz700'); const k4 = await mon();
  ok(k3 === 'green' && k4 === 'color', `the monitor: MZ-700 -> MZ-80K ${k3} -> MZ-700 ${k4}`);
  await model('mz80b'); await p.evaluate(() => { const s = document.getElementById('monitor'); s.value = 'color'; s.dispatchEvent(new Event('change')); });
  await model('mz80k'); const k5 = await mon(); await model('mz80b'); const k6 = await mon(); await model('mz2000'); const k7 = await mon();
  ok(k5 === 'green' && k6 === 'green' && k7 === 'color', `the monitor: MZ-80B (color by hand) -> MZ-80K ${k5} -> MZ-80B ${k6} -> MZ-2000 ${k7}`);
  await model('mz80k'); await p.evaluate(() => { const s = document.getElementById('monitor'); s.value = 'color'; s.dispatchEvent(new Event('change')); });
  await model('mz2000'); const k8 = await mon(); await model('mz80k'); const k9 = await mon();
  ok(k8 === 'color' && k9 === 'green', `chosen by hand on the MZ-80K: kept (${k8}), green again on the next switch to it (${k9})`);
  const px = await p.evaluate(() => { const out = new Uint32Array(640 * 400); mz.render400(out, null, document.getElementById('monitor').value); return Array.from(new Set(out)).map(v => (v >>> 0).toString(16)); });
  ok(px.includes('ff33ff66') && !px.includes('ffffffff'), 'the MZ-80K draws in green: ' + px.join());
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(bad ? 'OSK LABELS: ' + bad + ' FAILED' : 'OSK LABELS OK');
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
