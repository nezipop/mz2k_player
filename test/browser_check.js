// browser_check.js -- open the player (web/index.html, served locally) in headless Chrome, load files through the
//   file button, click to start, wait, take a screenshot, report errors.
//   node test/browser_check.js [file ...]   (default: test/disks/LIEBEL.d88)
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PW || '/opt/npm-tools/node_modules/playwright');
const root = path.join(__dirname, '..', 'web');
const files = process.argv.slice(2).filter(a => !a.startsWith('--'));
if (!files.length) files.push(path.join(__dirname, 'disks', 'LIEBEL.d88'));
const wait = +(process.env.WAIT || 6000);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1100, height: 1400 } });
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('dialog', d => d.accept(process.env.ANSWER || ''));
  await p.goto(`http://127.0.0.1:${port}/`);
  await p.waitForTimeout(800);
  if (process.env.MODEL) { await p.selectOption('#model', process.env.MODEL); await p.selectOption('#monitor', process.env.MONITOR || 'green'); }
  await p.setInputFiles('#file', files);
  await p.waitForTimeout(500);
  if (await p.isVisible('#dlg')) { if (process.env.ANSWER && await p.isVisible('#dlgInput')) await p.fill('#dlgInput', process.env.ANSWER); await p.click('#dlgBtns button'); await p.waitForTimeout(300); }
  await p.mouse.click(500, 300);
  await p.waitForTimeout(wait);
  const t = await p.evaluate(() => window.mz ? [window.mz.cpu.t, window.mz.cpu.pc, window.mz.model] : null);
  await p.screenshot({ path: '/tmp/browser.png' });
  console.log('cpu', t && (t[0] / 4e6).toFixed(2) + ' s emulated, pc ' + t[1].toString(16) + ' ' + t[2], 'errors:', errs.length ? errs.join(' | ') : 'none');
  await b.close(); srv.close();
});
