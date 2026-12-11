// Takes the pictures for the demo strip (web/img/demo/*.jpg, 320x240): for each .demoCard of the page, boots the demo and saves
// the title screen.  Run it after adding a demo to DEMOS in web/js/ui.js:   node tools/demo_thumbs.js [name ...]
//   (names: the pictures to take, e.g. hakoya; none = all of them)
// (needs Playwright; PLAYWRIGHT_PATH and CHROME_PATH can name them)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.join(__dirname, '..', 'web'), out = path.join(root, 'img', 'demo');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/json' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
});
srv.listen(0, async () => {
  const u = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const probe = await b.newPage({ viewport: { width: 1000, height: 900 } }); await probe.goto(u);
  const cards = await probe.$$eval('.demoCard', es => es.map(e => ({ sel: e.dataset.demo ? '[data-demo="' + e.dataset.demo + '"]' : '[data-demotape="' + e.dataset.demotape + '"]', img: e.querySelector('img').getAttribute('src').replace(/^.*\//, ''), tape: !!e.dataset.demotape })));
  await probe.close(); fs.mkdirSync(out, { recursive: true });
  const only = process.argv.slice(2).map(n => n.toLowerCase() + '.jpg');
  for (const c of cards.filter(c => !only.length || only.includes(c.img))) {
    const p = await b.newPage({ viewport: { width: 1000, height: 900 } }); await p.goto(u); await p.waitForTimeout(700);
    await p.evaluate(() => localStorage.clear());
    await p.click(c.sel); await p.waitForTimeout(300);
    { const bb = await p.locator('#screen').boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); }   // (the start screen's message lies over the screen)
    await p.waitForTimeout(c.tape ? 16000 : 9000);   // (a tape takes longer to reach its title)
    const url = await p.evaluate(() => { const s = document.getElementById('screen'), k = document.createElement('canvas'); k.width = 320; k.height = 240; k.getContext('2d').drawImage(s, 0, 0, 320, 240); return k.toDataURL('image/jpeg', 0.82); });
    fs.writeFileSync(path.join(out, c.img), Buffer.from(url.split(',')[1], 'base64')); console.log('wrote', c.img); await p.close();
  }
  await b.close(); srv.close();
});
