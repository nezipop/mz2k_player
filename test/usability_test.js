// usability_test.js -- the small usability things (2026-12-03): the sound button is a speaker picture with the volume
//   number beside the slider; the ステート heading says why クイック読み込み is grey; the pause button's words.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port, errs = []; let bad = 0;
  const chk = (name, ok, info) => { if (!ok) bad++; console.log((ok ? 'ok  ' : 'NG  ') + name + (info ? '  ' + info : '')); };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 1100, height: 1000 } })).newPage();
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(800);
  const T = sel => p.evaluate(s => document.querySelector(s).textContent, sel);
  // the speaker and the number
  chk('sound button has a picture', await p.evaluate(() => !!document.querySelector('#sound svg')));
  chk('volume number = slider', (await T('#volNum')) === await p.evaluate(() => document.getElementById('vol').value), await T('#volNum'));
  await p.evaluate(() => { const v = document.getElementById('vol'); v.value = 80; v.dispatchEvent(new Event('input', { bubbles: true })); });
  chk('number follows the slider', (await T('#volNum')) === '80');
  const was = await p.evaluate(() => document.getElementById('sound').classList.contains('on'));
  await p.click('#sound');
  const now = await p.evaluate(() => ({ on: document.getElementById('sound').classList.contains('on'), muted: document.querySelector('#sound').closest('.grp').classList.contains('muted'), t: document.getElementById('sound').title }));
  chk('click toggles, muted look + title', now.on === !was && now.muted === !now.on, now.t);
  // quick state note
  chk('no quick save: reason shown, button grey', /まだありません/.test(await T('#qNote')) && await p.evaluate(() => document.getElementById('qLoad').disabled), await T('#qNote'));
  chk('grey button has a reason in its title', /先に/.test(await p.evaluate(() => document.getElementById('qLoad').title)));
  await p.click('#qSave'); await p.waitForTimeout(300);
  chk('save while nothing runs says so', /動いていない/.test(await T('#toast')), await T('#toast'));
  await p.setInputFiles('#file', [path.join(root, 'demo/LIEBEL.d88')]); await p.waitForTimeout(400);
  { const bb = await (await p.$('#screen')).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }
  await p.waitForTimeout(2500);
  chk('pause button words (running)', (await T('#pause')) === '一時停止');
  await p.click('#pause'); await p.waitForTimeout(200);
  chk('pause button words (paused)', (await T('#pause')) === '再開');
  await p.click('#pause'); await p.waitForTimeout(200);
  await p.click('#qSave'); await p.waitForTimeout(600);
  chk('after quick save: time shown, button live', /^クイック保存: \d\d\/\d\d \d\d:\d\d$/.test(await T('#qNote')) && !(await p.evaluate(() => document.getElementById('qLoad').disabled)), await T('#qNote'));
  chk('shot button words', /画像/.test(await T('#shot')));
  // the … button: only on a narrow screen
  chk('wide screen: no … button, all shown', !(await p.isVisible('#moreBtn')) && await p.isVisible('#speed') && await p.isVisible('#shot') && await p.isVisible('#model'));
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(300);
  const vis = id => p.isVisible('#' + id);
  // (リセット… moved behind … too: a slip of a finger in a game on a phone)
  chk('narrow: … shown, speed / shot / model / monitor / reset hidden, pause and sound stay', await vis('moreBtn') && !(await vis('speed')) && !(await vis('shot')) && !(await vis('model')) && !(await vis('monitor')) && !(await vis('resetBtn')) && await vis('pause') && await vis('sound'));
  await p.click('#moreBtn'); await p.waitForTimeout(150);
  chk('narrow: … opens them', await vis('speed') && await vis('shot') && await vis('model') && await vis('monitor') && await vis('resetBtn') && (await p.getAttribute('#moreBtn', 'aria-expanded')) === 'true');
  await p.click('#moreBtn'); await p.waitForTimeout(150);
  chk('narrow: … closes them', !(await vis('speed')) && (await p.getAttribute('#moreBtn', 'aria-expanded')) === 'false');
  console.log((bad || errs.length ? 'USABILITY: NG' : 'USABILITY OK') + '  errors: ' + (errs.join(' | ') || 'none'));
  await b.close(); srv.close();
});
