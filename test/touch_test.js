// touch_test.js -- on a touch screen (phone), every button / select is at least 44 px high and inputs are 16 px or more.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } }); });
srv.listen(0, async () => {
  const port = srv.address().port; let bad = 0;
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  for (const [w, h, touch] of [[390, 844, true], [1100, 800, false]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 3, hasTouch: touch, isMobile: touch });
    const p = await ctx.newPage(); await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById('oskBtn').click()); await p.waitForTimeout(300);
    const r = await p.evaluate(() => {
      const small = [], fs = [];
      for (const e of document.querySelectorAll('button, select, label.btn, #osk .k')) {
        const b = e.getBoundingClientRect(); if (!b.width || !b.height) continue;
        if (b.height < 43.5) small.push((e.id || e.className || e.tagName) + ' ' + e.textContent.trim().slice(0, 8) + ' h=' + b.height.toFixed(0));
      }
      for (const e of document.querySelectorAll('input[type=text], input[type=number], select')) { const b = e.getBoundingClientRect(); if (b.width && parseFloat(getComputedStyle(e).fontSize) < 16) fs.push(e.id || e.tagName); }
      return { coarse: matchMedia('(pointer: coarse)').matches, small, fs };
    });
    console.log(`${w}x${h} touch=${touch} coarse=${r.coarse}: small ${r.small.length} ${r.small.slice(0, 8).join(' | ')}; font<16: ${r.fs.join(',') || 'none'}`);
    if (touch && (r.small.length || r.fs.length)) bad++;
    await ctx.close();
  }
  await b.close(); srv.close(); console.log(bad ? 'NG' : 'OK'); process.exit(bad ? 1 : 0);
});
