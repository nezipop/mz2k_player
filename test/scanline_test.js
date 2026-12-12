// scanline_test.js -- 走査線 (なし / 弱 / 強): the screen white, then a column of the canvas
//   read (the G-RAM filled directly, all pages shown): none = even; 弱 / 強 = stripes, 強 darker than 弱; a small screen (under 2 of its dots an MZ line) = none
//   whatever is set; the saved PNG (画面を保存) has the stripes as set, 4:3 dots and square dots alike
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
  const ctx = await b.newContext({ viewport: { width: 1100, height: 1400 } }), p = await ctx.newPage();
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
  await p.click('#b2kcBoot2'); await p.waitForTimeout(3000);
  await p.evaluate(() => { const m = window.mz; for (const g of m.gram) g.fill(255); m.outp(0xF6, 7); m.dirty = true; }); await p.waitForTimeout(800);
  // the brightness down the middle column, rows 30%-70% of the canvas: the spread (max - min) and the mean
  const prof = () => p.evaluate(() => { const c = document.getElementById('screen'), g = c.getContext('2d'), x = c.width >> 1;
    const d = g.getImageData(x, 0, 1, c.height).data, v = []; for (let y = Math.floor(c.height * 0.3); y < c.height * 0.7; y++) v.push(d[y * 4] + d[y * 4 + 1] + d[y * 4 + 2]);
    return { min: Math.min(...v), max: Math.max(...v), mean: v.reduce((a, b) => a + b, 0) / v.length, h: c.height }; });
  const setScan = async v => { await p.evaluate(v => { const s = document.getElementById('scan'); s.value = v; s.dispatchEvent(new Event('change')); }, v); await p.waitForTimeout(300); };
  await setScan('off'); const off = await prof();
  await setScan('weak'); const weak = await prof();
  await setScan('strong'); const strong = await prof();
  ok(off.max - off.min < 30, `なし: even (${off.min}-${off.max}, canvas ${off.h} px high)`);
  ok(weak.max - weak.min > 100 && weak.mean < off.mean, `弱: stripes (${weak.min}-${weak.max}, mean ${weak.mean.toFixed(0)})`);
  ok(strong.max - strong.min > weak.max - weak.min && strong.mean < weak.mean, `強: darker stripes (${strong.min}-${strong.max}, mean ${strong.mean.toFixed(0)})`);
  const kept = await p.evaluate(() => { for (let i = 0; i < localStorage.length; i++) { const v = localStorage.getItem(localStorage.key(i)); if (/"scan"/.test(v)) return JSON.parse(v).scan; } return null; });
  ok(kept === 'strong', '強 kept in the settings (' + kept + ')');
  // the saved PNG: stripes as set (a player's report, 2026-12-02), with 4:3 dots (1280 x 960) and square dots (640 x 400)
  const shot = async () => { const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#shot')]);
    const buf = fs.readFileSync(await dl.path());
    return p.evaluate(async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
      const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(c.width >> 1, 0, 1, c.height).data, v = []; for (let y = Math.floor(c.height * 0.3); y < c.height * 0.7; y++) v.push(d[y * 4] + d[y * 4 + 1] + d[y * 4 + 2]);
      return { w: c.width, h: c.height, min: Math.min(...v), max: Math.max(...v) }; }, buf.toString('base64')); };
  const setDots = async v => { await p.evaluate(v => { const s = document.getElementById('dots'); s.checked = v; s.dispatchEvent(new Event('change')); }, v); await p.waitForTimeout(300); };
  for (const dots of [false, true]) {
    await setDots(dots);
    await setScan('strong'); const on = await shot();
    await setScan('off'); const no = await shot();
    ok(on.max - on.min > 100 && no.max - no.min < 30, `the saved PNG, ${dots ? 'square' : '4:3'} dots (${on.w} x ${on.h}): 強 striped (${on.min}-${on.max}), なし even (${no.min}-${no.max})`);
  }
  await setDots(false); await setScan('strong');
  // a small screen: no stripes even with 強
  await p.setViewportSize({ width: 360, height: 1400 }); await p.waitForTimeout(800);
  const small = await prof();
  ok(small.h / 200 < 2 ? small.max - small.min < 30 : true, `a small screen (${small.h} px high, ${(small.h / 200).toFixed(2)} a line): ${small.h / 200 < 2 ? 'no stripes' : 'big enough, not checked'} (${small.min}-${small.max})`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(bad ? 'SCANLINE: ' + bad + ' FAILED' : 'SCANLINE OK');
  await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
