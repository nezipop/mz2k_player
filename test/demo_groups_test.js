// demo_groups_test.js -- the demos by machine (2026-12-11, 作者 chose plan B): a heading a family, the machine chosen now
//   first (marked いまの機種), the others in the title's order; no heading for a family without demos (80B for now);
//   the card names show under the pictures (a button's inline-flex had pushed them out); the list follows the machine.
//   node test/demo_groups_test.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(['/opt/node-tools/node_modules/playwright', '/opt/npm-tools/node_modules/playwright'].find(x => fs.existsSync(x)));
const root = path.join(__dirname, '..', 'web'); const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const u = `http://127.0.0.1:${srv.address().port}/`, errs = []; let fails = 0;
  const ck = (n, ok, d) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' (' + d + ')' : '')); if (!ok) fails++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const open = async (vp, extra) => { const p = await b.newPage(Object.assign({ viewport: vp }, extra || {})); p.on('pageerror', e => errs.push(String(e))); await p.goto(u); await p.waitForTimeout(800); return p; };
  const groups = p => p.$$eval('#demoGroups .demoGrp', gs => gs.map(g => ({ fam: g.dataset.fam, head: g.querySelector('.demoHead b').textContent, now: !!g.querySelector('.demoHead .now'),
    n: g.querySelectorAll('.demoCard').length, titles: [...g.querySelectorAll('.demoCard span')].map(s => s.firstChild.textContent.trim()) })));
  let p = await open({ width: 1280, height: 800 });
  let g = await groups(p);
  ck('first visit (MZ-2000): 2000 first, then 80K, 700', g.map(x => x.fam).join() === 'mz2000,mz80k,mz700', JSON.stringify(g.map(x => x.head)));
  ck('headings', g.map(x => x.head).join('|') === 'MZ-2000 / 2200 共通|MZ-80K|MZ-700');
  ck('only the first is いまの機種', g.map(x => x.now).join() === 'true,false,false');
  ck('no 80B heading while there is no 80B demo', !g.some(x => x.fam === 'mz80b'));
  ck('cards in their groups', g[0].n === 6 && g[1].titles.join() === 'HAKOYA,STAR FORT' && g[2].titles.join() === 'STAR FORT', JSON.stringify(g.map(x => x.titles)));
  const tl = await p.$$eval('.demoCard', cs => cs.map(c => { const i = c.querySelector('img').getBoundingClientRect(), s = c.querySelector('span').getBoundingClientRect(), r = c.getBoundingClientRect();
    return s.height > 8 && s.top >= i.bottom - 1 && s.bottom <= r.bottom + 1 && s.width > 50; }));
  ck('every card name shows under its picture', tl.length === 9 && tl.every(Boolean), JSON.stringify(tl));
  // the 機種 menu: the list follows
  await p.selectOption('#model', 'mz700'); await p.waitForTimeout(300);
  g = await groups(p);
  ck('MZ-700 chosen: 700 first (marked), then 80K, 2000', g.map(x => x.fam).join() === 'mz700,mz80k,mz2000' && g[0].now && !g[1].now, JSON.stringify(g.map(x => x.fam)));
  await p.selectOption('#model', 'mz2200'); await p.waitForTimeout(300);
  g = await groups(p);
  ck('MZ-2200 chosen: the 2000 / 2200 group first', g[0].fam === 'mz2000' && g[0].now);
  // a card of another machine: switches the machine and the list, and the cards still answer after being made again
  await p.click('.demoCard[data-demotape="demo/HAKOYA.mzt"]'); await p.waitForTimeout(1500);
  g = await groups(p);
  ck('HAKOYA: the machine becomes the MZ-80K, its group first', (await p.$eval('#model', e => e.value)) === 'mz80k' && g[0].fam === 'mz80k' && g[0].now, JSON.stringify(g.map(x => x.fam)));
  await p.click('.demoCard[data-demo="demo/WIREGATE.d88"]'); await p.waitForTimeout(1500);
  ck('WIREGATE after that: MZ-2000 and the disk in', (await p.$eval('#model', e => e.value)) === 'mz2000' && await p.evaluate(() => /WIREGATE/i.test(document.getElementById('drives').textContent)));
  await p.reload(); await p.waitForTimeout(800);
  ck('the machine kept after a reload orders the list', (await groups(p))[0].fam === 'mz2000');
  await p.close();
  // phone: the 80K and 700 groups share a line; the page does not scroll sideways
  p = await open({ width: 390, height: 844 }, { hasTouch: true, isMobile: true });
  const ph = await p.evaluate(() => { const gs = [...document.querySelectorAll('#demoGroups .demoGrp')].map(g => g.getBoundingClientRect());
    return { sameLine: Math.abs(gs[1].top - gs[2].top) < 2, below: gs[1].top > gs[0].bottom - 1, noXScroll: document.documentElement.scrollWidth <= window.innerWidth + 1 }; });
  ck('phone: the 80K group (two demos) under the long one, no sideways scroll', ph.below && ph.noXScroll, JSON.stringify(ph));   // (2026-12-12: STAR FORT for MZ-80K joined HAKOYA, so the 80K and 700 groups no longer share a line on a phone)
  await p.close();
  ck('no page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
});
