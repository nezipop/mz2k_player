// pad_finish_test.js -- playing with a game controller, the finish (2026-12-05).  A mocked pad and a mocked Screen Wake Lock.
//   - the screen kept on: only while a pad is connected and the MZ runs; let go on pause, unplug, hidden page
//   - Select + L1 = quick save, Select + R1 = quick load; nothing reaches the MZ while Select is down
//   - 全画面: the button shows where the browser has it; the screen alone fills the display, the picture as big as it goes
//   node test/pad_finish_test.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(['/opt/node-tools/node_modules/playwright', '/opt/npm-tools/node_modules/playwright'].find(x => fs.existsSync(x)));
const root = path.join(__dirname, '..', 'web'); const types = { '.html': 'text/html', '.js': 'text/javascript' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port, errs = []; let fails = 0;
  const ck = (n, ok, d) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' (' + d + ')' : '')); if (!ok) fails++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const ctx = await b.newContext({ viewport: { width: 1000, height: 760 } });
  await ctx.addInitScript(() => {
    window.__pad = { connected: true, index: 0, id: 'Mock Pad (STANDARD GAMEPAD)', mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
    window.__present = false; navigator.getGamepads = () => [window.__present ? window.__pad : null, null, null, null];
    window.__btns = list => { for (let i = 0; i < 17; i++) window.__pad.buttons[i] = { pressed: list.includes(i), value: list.includes(i) ? 1 : 0 }; };
    window.__plug = on => { window.__present = on; window.dispatchEvent(Object.assign(new Event(on ? 'gamepadconnected' : 'gamepaddisconnected'), { gamepad: window.__pad })); };
    window.__wake = 0;   // locks held now
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window.__wake++; const l = new EventTarget(); l.released = false; l.release = async () => { if (!l.released) { l.released = true; window.__wake--; l.dispatchEvent(new Event('release')); } }; return l; } } });
  });
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
  const fr = () => p.waitForTimeout(150), btns = async l => { await p.evaluate(x => window.__btns(x), l); await fr(); };
  const wake = () => p.evaluate(() => window.__wake);
  const down = () => p.evaluate(() => { const out = []; window.MZKEYS.NAMES.forEach((r, ri) => r.forEach((n, bi) => { if (n && (window.mz.keys[ri] >> bi & 1)) out.push(n); })); return out.sort().join(','); });
  await p.click('[data-demo="demo/XELABLADE.d88"]'); await p.waitForTimeout(300); await p.mouse.click(500, 300); await p.waitForTimeout(2500);
  ck('running, no pad: screen not kept on', await wake() === 0, await wake());
  await p.evaluate(() => window.__plug(true)); await fr();
  ck('pad connected: screen kept on', await wake() === 1, await wake());
  await btns([9]); await btns([]);
  ck('paused (Start): let go', await wake() === 0, await wake());
  await btns([9]); await btns([]);
  ck('resumed: kept on again', await wake() === 1, await wake());
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await fr();
  ck('page hidden: let go', await wake() === 0, await wake());
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); }); await fr();
  ck('page back: kept on again', await wake() === 1, await wake());
  ck('only one lock at a time', await wake() === 1);
  // Select + L1 / R1
  await btns([8]); ck('Select alone: nothing to the MZ', await down() === '', await down());
  await btns([8, 0]); ck('Select + A: A not sent', await down() === '', await down());
  await btns([]); await p.waitForTimeout(500);
  await btns([8, 4]); await btns([]); await p.waitForTimeout(1200);
  const q1 = await p.evaluate(async () => { const r = await window.MZStore.get('state:q'); return r && r.time; });
  ck('Select + L1: quick save', !!q1, (await p.textContent('#toast')));
  const tSaved = await p.evaluate(() => window.mz.cpu.t);
  await p.waitForTimeout(2500);
  await btns([8, 5]); await btns([]); await p.waitForTimeout(1500);
  const tNow = await p.evaluate(() => window.mz.cpu.t);
  ck('Select + R1: quick load (the MZ back in time)', tNow < tSaved + 2.4 * 4e6, 't ' + tNow + ' saved ' + tSaved);
  ck('A alone still fires after', (await btns([0]), await down()) === 'SPACE', await down()); await btns([]);
  await p.evaluate(() => window.__plug(false)); await fr();
  ck('pad unplugged: let go', await wake() === 0, await wake());
  // 全画面
  ck('full screen button shown (Chrome has it)', await p.isVisible('#fsBtn'));
  await p.click('#fsBtn'); await p.waitForTimeout(800);
  const fs1 = await p.evaluate(() => { const c = document.getElementById('screen').getBoundingClientRect(); return { el: document.fullscreenElement && document.fullscreenElement.id, w: Math.round(c.width), h: Math.round(c.height), vw: innerWidth, vh: innerHeight }; });
  ck('full screen: the screen alone', fs1.el === 'screenWrap', JSON.stringify(fs1));
  ck('full screen: the picture fills one side', Math.max(fs1.w / fs1.vw, fs1.h / fs1.vh) > 0.84 && fs1.w <= fs1.vw + 1 && fs1.h <= fs1.vh + 1, JSON.stringify(fs1));
  ck('full screen: the toast shows inside', await p.evaluate(() => document.getElementById('screenWrap').contains(document.getElementById('toast'))));
  await p.evaluate(() => document.exitFullscreen()); await p.waitForTimeout(600);
  const fs2 = await p.evaluate(() => ({ el: !!document.fullscreenElement, cw: document.getElementById('screen').style.width, toast: document.getElementById('toast').parentElement.id }));
  ck('left full screen: back as before', !fs2.el && fs2.cw === '' && fs2.toast !== 'screenWrap', JSON.stringify(fs2));
  ck('no page errors', !errs.length, errs.join(' | '));
  await b.close(); srv.close(); console.log(fails ? fails + ' FAIL' : 'all ok'); process.exit(fails ? 1 : 0);
});
