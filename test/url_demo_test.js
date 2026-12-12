// url_demo_test.js -- a demo named in the address (2026-12-10): .../#xela or ?game=xela opens the player with that demo
//   in and the start screen naming it (and 続きから when there is an auto save); one tap starts it.  Clicking a demo puts #name in the address without
//   a new history entry; a file of one's own takes it away; an unknown name opens the player as usual with a note.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
const res = []; const ck = (name, ok, info) => { res.push(ok); console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || info === undefined ? '' : ' ' + JSON.stringify(info))); };
srv.listen(0, async () => {
  const port = srv.address().port, base = `http://127.0.0.1:${port}/`, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(String(e)));
  const tap = () => p.evaluate(() => document.getElementById('screen').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  const st = () => p.evaluate(() => ({
    running: !!(window.mz && mz.cpu.t > 0), model: window.mz ? mz.model : null,
    disk: window.mz && mz.fdc.disks[0] ? true : false, tape: window.mz ? mz.tape.loaded() : false,
    msg: document.getElementById('msg').hidden ? '' : document.getElementById('msg').textContent,
    resume: !!document.getElementById('resumeBtn'), toast: document.getElementById('toast').hidden ? '' : document.getElementById('toast').textContent,
    url: location.href, hist: history.length, monitor: document.getElementById('monitor').value }));

  // 1. #xela: the start screen names it, the disk is in; a tap starts XELA BLADE on the MZ-2000
  await p.goto(base + '#xela'); await p.waitForTimeout(1200);
  let s = await st();
  ck('#xela: start screen names XELA BLADE (first visit: no 続きから)', /XELA BLADE を始める/.test(s.msg) && !s.resume, s);
  await tap(); await p.waitForTimeout(3000); s = await st();
  ck('#xela: one tap starts it on the MZ-2000 from drive 1', s.running && s.model === 'mz2000' && s.disk && await p.evaluate(() => document.body.textContent.includes('XELA BLADE.d88')), s);
  ck('#xela: the address keeps #xela', s.url === base + '#xela', s);

  // 2. clicking another demo: the address becomes #zeroline, no new history entry, the tape demo runs (color monitor)
  const h0 = s.hist;
  await p.evaluate(() => { document.getElementById('foldDemo').open = true; });
  await p.click('[data-demotape="demo/ZEROLINE.mzt"]'); await p.waitForTimeout(1500); s = await st();
  ck('click ZEROLINE: address #zeroline, history not grown', s.url === base + '#zeroline' && s.hist === h0, s);
  ck('click ZEROLINE: running from the tape on the color monitor', s.running && s.tape && !s.disk && s.monitor === 'color', s);

  // 3. typing another name in the address while running (hashchange): that demo, at once (the sound is already allowed)
  await p.evaluate(() => { location.hash = 'LimitOver'; }); await p.waitForTimeout(1500); s = await st();
  ck('hash changed to LimitOver: LIMIT OVER runs, address tidied to #limitover', s.running && s.disk && !s.tape && s.url === base + '#limitover' &&
    await p.evaluate(() => document.body.textContent.includes('LIMIT OVER.d88')), s);

  // 4. a file of one's own: the demo name goes away
  await p.setInputFiles('#file', { name: 'x.mzt', mimeType: 'application/octet-stream', buffer: fs.readFileSync(path.join(root, 'demo', 'TANUKI_TUMBLE.mzt')) });
  await p.waitForTimeout(1200); s = await st();
  ck('own file: the address names no demo', s.url === base, s);

  // 5. ?game=tanuki_tumble (the file's name, query form) on a fresh page: TANUKI TUMBLE on the start screen
  const q = await ctx.newPage(); q.on('pageerror', e => errs.push(String(e)));
  await q.goto(base + '?game=TANUKI_TUMBLE'); await q.waitForTimeout(1200);
  let m = await q.evaluate(() => ({ msg: document.getElementById('msg').textContent, url: location.href, tape: document.body.textContent.includes('TANUKI_TUMBLE.mzt') }));
  ck('?game=TANUKI_TUMBLE: start screen names TANUKI TUMBLE, address #tanuki', /TANUKI TUMBLE を始める/.test(m.msg) && m.url === base + '#tanuki' && m.tape, m);

  // 6. an unknown name: the usual start screen, a note, the name taken out of the address
  await q.goto(base + '#nosuchgame'); await q.reload(); await q.waitForTimeout(1000);
  m = await q.evaluate(() => ({ msg: document.getElementById('msg').textContent, toast: document.getElementById('toast').textContent, shown: !document.getElementById('toast').hidden, url: location.href }));
  ck('#nosuchgame: usual start, note shown, address cleared', /始める/.test(m.msg) && !/を始める/.test(m.msg) && m.shown && /nosuchgame」というデモはありません/.test(m.toast) && m.url === base, m);

  // 7. the link pages (web/play/, tools/play_pages.py): one per demo, with the card's title and picture, sending on to ../#name
  const uijs = fs.readFileSync(path.join(root, 'js', 'ui.js'), 'utf8');
  const keys = [...uijs.matchAll(/title: '([^']+)', img: '([a-z0-9_]+)'/g)].map(m => [m[1], m[2]]);
  for (const [title, key] of keys) {
    const f = path.join(root, 'play', key + '.html'), h = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    ck('play/' + key + '.html: card title, picture, sends on to ../#' + key, h.includes('<meta property="og:title" content="' + title + ' — MZ-2K Player">') &&
      h.includes('content="https://nezipop.github.io/mzplayer/img/card/' + key + '.png"') && h.includes('twitter:card" content="summary_large_image"') &&
      h.includes("location.replace('../#" + key + "')") && fs.existsSync(path.join(root, 'img', 'card', key + '.png')));
  }
  await q.goto(base + 'play/xela.html'); await q.waitForTimeout(1500);
  m = await q.evaluate(() => ({ msg: document.getElementById('msg').textContent, url: location.href }));
  ck('play/xela.html in a browser: the player with XELA BLADE on the start screen', m.url === base + '#xela' && /XELA BLADE を始める/.test(m.msg), m);
  // 8. with an auto save: a reload on #xela still offers 続きから beside the demo
  await q.evaluate(async () => { await MZStore.put('state:a', { name: 'XELA BLADE', time: Date.now(), model: 'mz2000', thumb: '', bytes: new Uint8Array(4) }); });
  await q.goto(base + '#xela'); await q.reload(); await q.waitForTimeout(1200);
  m = await q.evaluate(() => ({ msg: document.getElementById('msg').textContent, resume: !!document.getElementById('resumeBtn') }));
  ck('#xela with an auto save: 続きから offered beside XELA BLADE', /XELA BLADE を始める/.test(m.msg) && m.resume, m);

  ck('no page errors', errs.length === 0, errs);
  await b.close(); srv.close();
  const bad = res.filter(x => !x).length;
  console.log(bad ? bad + ' FAILED' : 'all ' + res.length + ' ok');
  process.exit(bad ? 1 : 0);
});
