// pad_touch_test.js -- the "ゲーム" pane's edit mode with a finger (iPhone report 2026-12-05: the keys hardly answered and the
//   page behind them moved).  Real touch events through Chrome's DevTools (Input.dispatchTouchEvent), phone held upright
//   and sideways, XELA BLADE.  Checks: a tap on ＋ and on a key opens the picker; a drag moves the key and not the page;
//   a swipe on the gap between the keys moves nothing; with the picker open, a swipe on its backdrop or past the end of its
//   list does not move the page.  (Chrome only: WebKit's touch handling on a real iPhone is not checked here.)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || (fs.existsSync('/opt/npm-tools/node_modules/playwright') ? '/opt/npm-tools/node_modules/playwright' : '/opt/node-tools/node_modules/playwright'));
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
srv.listen(0, async () => {
  const port = srv.address().port; let fails = 0;
  const ck = (n, ok, d) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' (' + d + ')' : '')); if (!ok) fails++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  for (const [w, h] of [[390, 844], [844, 390]]) {
    const tag = w < h ? '[upright] ' : '[sideways] ', errs = [];
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
    const cdp = await ctx.newCDPSession(p);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const tapAt = async c => { await touch('touchStart', c.x, c.y); await p.waitForTimeout(50); await touch('touchEnd'); await p.waitForTimeout(250); };
    const swipe = async (c, dx, dy) => { await touch('touchStart', c.x, c.y); for (let i = 1; i <= 10; i++) { await p.waitForTimeout(16); await touch('touchMove', c.x + dx * i / 10, c.y + dy * i / 10); } await touch('touchEnd'); await p.waitForTimeout(500); };
    const scrolls = () => p.evaluate(() => [Math.round(scrollY), document.getElementById('osk').scrollTop].join(','));
    const ctr = (sel, text) => p.evaluate(([sel, text]) => { const k = [...document.querySelectorAll(sel)].find(x => !text || x.textContent === text); if (!k) return null; const r = k.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, [sel, text]);
    const pick = () => p.isVisible('#padPick'), closePick = () => p.evaluate(() => { const x = document.querySelector('#padPick'); if (x) [...x.querySelectorAll('.btns button')].find(b => b.textContent === 'やめる').click(); });
    const prof = () => p.evaluate(() => (JSON.parse(localStorage.getItem('mz2k-pads') || '{}').gdab811b8 || {}).keys || null);
    await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
    // the player's own keys for XELA BLADE, as the author's preset was before 2026-12-05 (撃つ 撃つ / ポーズ), so the steps below have a ポーズ key to move
    await p.evaluate(() => localStorage.setItem('mz2k-pads', JSON.stringify({ gdab811b8: { num: true, rows: [[{ k: 'SPACE', l: '撃つ', w: 2 }, { k: 'CR', l: '撃つ' }], [{ k: 'P', l: 'ポーズ' }]] } })));
    await p.setInputFiles('#file', [root + '/demo/XELABLADE.d88']); await p.waitForTimeout(400);
    if (await p.isVisible('#dlg')) await p.click('#dlgBtns button');
    await p.mouse.click(w / 2, 200); await p.waitForTimeout(2500);
    await p.evaluate(() => document.getElementById('oskBtn').click()); await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelector('#osk .padEdit').click()); await p.waitForTimeout(300);
    // 1 a finger on ＋ (it used 'click', which a cancelled touchend takes away)
    await tapAt(await ctr('#osk .side .k.plus'));
    ck(tag + 'a tap on ＋ opens the picker', await pick()); await closePick(); await p.waitForTimeout(100);
    // 2 a finger on a key
    await tapAt(await ctr('#osk .side .k:not(.plus)', 'ポーズ'));
    ck(tag + 'a tap on a key opens the picker', await pick()); await closePick(); await p.waitForTimeout(100);
    // 3 drag ポーズ (column 0, row 2, 3 wide) one row down onto the free row: the key moves, the page does not
    let s0 = await scrolls();
    await swipe(await ctr('#osk .side .k:not(.plus)', 'ポーズ'), 0, 54);
    let po = ((await prof()) || []).find(k => k.l === 'ポーズ');
    ck(tag + 'a drag moves the key one row down', po && po.r === 2, JSON.stringify(po));
    ck(tag + 'the page did not move with the drag', (await scrolls()) === s0, s0 + ' -> ' + await scrolls());
    // 4 a swipe that starts on the gap between two keys of the edit grid
    const gap = await p.evaluate(() => { const ks = [...document.querySelectorAll('#osk .side.editing .k')]; const a = ks[0].getBoundingClientRect(); return { x: a.right + 1, y: a.top + a.height / 2 }; });
    const onGap = await p.evaluate(c => { const e = document.elementFromPoint(c.x, c.y); return e && e.classList.contains('side'); }, gap);
    s0 = await scrolls(); await swipe(gap, 0, -120);
    ck(tag + 'a swipe on the gap between the keys moves nothing' + (onGap ? '' : ' (point not on the gap)'), (await scrolls()) === s0, s0 + ' -> ' + await scrolls());
    // 5 the picker: the backdrop, and the list past its end
    await tapAt(await ctr('#osk .side .k.plus'));
    ck(tag + 'picker open again', await pick());
    s0 = await scrolls(); await swipe({ x: 4, y: h / 2 }, 0, -150);
    ck(tag + 'a swipe on the picker\'s backdrop does not move the page', (await scrolls()) === s0, s0 + ' -> ' + await scrolls());
    const grid = await ctr('#padPick .grid');
    s0 = await scrolls();
    for (let i = 0; i < 3; i++) await swipe({ x: w / 2, y: Math.min(h - 40, grid.y + 60) }, 0, -250);
    const inner = await p.evaluate(() => { const b = document.querySelector('#padPick .box'); return [b.scrollTop, b.scrollHeight - b.clientHeight]; });
    ck(tag + 'the list scrolls inside the picker (if it is longer than the window)', inner[1] <= 0 || inner[0] > 0, inner.join('/'));
    ck(tag + 'and the page behind stays still', (await scrolls()) === s0, s0 + ' -> ' + await scrolls());
    await closePick(); await p.waitForTimeout(100);
    // (sideways with the keys out, the page never scrolls: the pad lies over the screen, index.html's landscape rules, 2026-12-05)
    ck(tag + 'the page scrolls again after the picker closes', await p.evaluate(() => !document.body.classList.contains('pickOpen') && (getComputedStyle(document.documentElement).overflow !== 'hidden' || (document.body.classList.contains('oskOn') && innerWidth > innerHeight))));
    ck(tag + 'errors none', !errs.length, errs.join(' | '));
    await ctx.close();
  }
  await b.close(); srv.close(); console.log(fails ? 'PAD TOUCH FAILED' : 'PAD TOUCH OK'); process.exit(fails ? 1 : 0);
});
