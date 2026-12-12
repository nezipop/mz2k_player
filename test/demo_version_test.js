// demo_version_test.js -- a new version of a demo (2026-12-10, the author): replacing its file in web/demo/ is enough.
//   The file is asked for with cache 'no-cache' (here the server says max-age=600, as GitHub Pages does, and a new file still
//   shows at once); a demo left in the drive / tape is taken afresh when the page opens again without #name (a file of one's
//   own is not); the player's own pad and settings of an older version (DEMOS ids) follow to the new one; 続きから says when
//   the auto save is of an older version (a state records its game id).
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const pw = ['/opt/node-tools/node_modules/playwright', '/opt/npm-tools/node_modules/playwright'].find(x => fs.existsSync(x)) || 'playwright';
const { chromium } = require(process.env.PW || pw);
const root = path.join(__dirname, '..', 'web');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png' };
const ZERO = fs.readFileSync(path.join(root, 'demo', 'ZEROLINE.mzt')), TANUKI = fs.readFileSync(path.join(root, 'demo', 'TANUKI_TUMBLE.mzt'));
let zeroFile = ZERO;   // what the server gives for demo/ZEROLINE.mzt (TANUKI's bytes stand for "a new version")
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/demo/ZEROLINE.mzt') { r.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'max-age=600' }); r.end(zeroFile); return; }
  const f = path.join(root, u.replace(/^\/$/, '/index.html'));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});
const res = []; const ck = (name, ok, info) => { res.push(ok); console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok || info === undefined ? '' : ' ' + JSON.stringify(info))); };
srv.listen(0, async () => {
  const port = srv.address().port, base = `http://127.0.0.1:${port}/`, errs = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(String(e)));
  const tap = () => p.evaluate(() => document.getElementById('screen').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  const session = () => p.evaluate(async () => { const s = await MZStore.get('session'); return s ? { demo: s.demo || null, tape: (s.tape || []).map(t => t.name + ':' + t.bytes.length) } : null; });
  const clickZero = async () => { await p.evaluate(() => { document.getElementById('foldDemo').open = true; }); await p.click('[data-demotape="demo/ZEROLINE.mzt"]'); await p.waitForTimeout(1200); };
  const waitId = async id => { let g = null; for (let i = 0; i < 30 && g !== id; i++) { await p.waitForTimeout(700); g = await p.evaluate(() => window.mz && mz.gameId); } return g; };

  // 0. the player's own pad and settings kept for ZEROLINE V0.36 (g8ded1d83), before V0.39 (g68f1e0eb) came
  await p.goto(base); await p.waitForTimeout(800);
  await p.evaluate(() => {
    localStorage.setItem('mz2k-pads', JSON.stringify({ g8ded1d83: { num: true, keys: [{ k: 'SPACE', l: 'OLDPAD', c: 0, r: 0, w: 1, h: 1 }] } }));
    localStorage.setItem('mz2k-game-settings', JSON.stringify({ g8ded1d83: { monitor: 'green', scan: 'off', dots: false, speed: 1 } }));
  });
  await p.reload(); await p.waitForTimeout(800);
  ck('the ZEROLINE card shows its version', await p.evaluate(() => document.querySelector('[data-demotape="demo/ZEROLINE.mzt"]').textContent.includes('V0.39')));

  // 1. the new version starts: the old version's own pad and settings are copied to it and put on
  await clickZero(); await tap();
  let g = await waitId('g68f1e0eb');
  ck('ZEROLINE V0.39 runs (game id g68f1e0eb)', g === 'g68f1e0eb', g);
  await p.waitForTimeout(500);
  let o = await p.evaluate(() => ({ pad: (JSON.parse(localStorage.getItem('mz2k-pads') || '{}').g68f1e0eb || {}).keys, gs: JSON.parse(localStorage.getItem('mz2k-game-settings') || '{}').g68f1e0eb, monitor: document.getElementById('monitor').value }));
  ck('own pad of V0.36 copied to V0.39', !!(o.pad && o.pad[0].l === 'OLDPAD'), o);
  ck('own settings of V0.36 copied to V0.39 and put on (green monitor)', !!(o.gs && o.gs.monitor === 'green') && o.monitor === 'green', o);
  let s = await session();
  ck('the session knows the demo in the tape', s && s.demo === 'zeroline' && s.tape[0] === 'ZEROLINE.mzt:' + ZERO.length, s);

  // 2. a new file on the server (max-age=600): a plain fetch still gets the old one from the cache, the demo card the new one
  zeroFile = TANUKI;
  const plain = await p.evaluate(async () => (await (await fetch('demo/ZEROLINE.mzt')).arrayBuffer()).byteLength);
  ck('(control) a plain fetch is served the cached old file', plain === ZERO.length, plain);
  await clickZero();
  s = await session();
  ck('clicking the card again takes the new file at once (no-cache)', s && s.tape[0] === 'ZEROLINE.mzt:' + TANUKI.length && s.demo === 'zeroline', s);

  // 3. the page opened again without #name (as from the home screen): the demo is taken afresh, not the copy kept here
  zeroFile = ZERO;
  await p.goto(base); await p.waitForTimeout(1500);
  s = await session();
  ck('opened without #name: the demo in the tape is the server\'s newest', s && s.tape[0] === 'ZEROLINE.mzt:' + ZERO.length && s.demo === 'zeroline', s);
  ck('opened without #name: the start screen is shown', await p.evaluate(() => !document.getElementById('msg').hidden && /始める/.test(document.getElementById('msg').textContent)));

  // 4. a file of one's own is kept as it is
  await p.setInputFiles('#file', { name: 'own.mzt', mimeType: 'application/octet-stream', buffer: TANUKI });
  await p.waitForTimeout(1200);
  s = await session();
  ck('own file: the session names no demo', s && s.demo === null && s.tape[0] === 'own.mzt:' + TANUKI.length, s);
  await p.goto(base); await p.waitForTimeout(1500);
  s = await session();
  ck('own file: opened again, it is still in the tape', s && s.demo === null && s.tape[0] === 'own.mzt:' + TANUKI.length, s);

  // 5. 続きから of an older version says so; of the newest it does not
  const resumeText = async id => {
    await p.evaluate(async id => { await MZStore.put('state:a', { name: 'ZEROLINE.mzt', time: Date.now(), model: 'mz2000', gameId: id, thumb: '', bytes: new Uint8Array(4) }); }, id);
    await p.goto(base); await p.waitForTimeout(1200);
    return p.evaluate(() => { const r = document.getElementById('resumeBtn'); return r ? r.textContent : null; });
  };
  let t = await resumeText('g8ded1d83');
  ck('続きから of V0.36: marked 旧版', !!t && /旧版/.test(t), t);
  t = await resumeText('g68f1e0eb');
  ck('続きから of V0.39: no mark', !!t && !/旧版/.test(t), t);
  await p.evaluate(() => MZStore.del('state:a'));

  // 6. a state records the game id, and brings it back (state.js keeps it: the game's pad, not the standard one)
  await p.goto(base + '#zeroline'); await p.waitForTimeout(1200); await tap();
  g = await waitId('g68f1e0eb');
  await p.click('#qSave'); await p.waitForTimeout(1200);
  const rec = await p.evaluate(async () => { const r = await MZStore.get('state:q'); return r && r.gameId; });
  ck('the quick save records the game id', rec === 'g68f1e0eb', rec);
  await p.goto(base); await p.waitForTimeout(1200);
  await p.evaluate(() => document.getElementById('qLoad').click()); await p.waitForTimeout(2000);
  g = await p.evaluate(() => window.mz && mz.gameId);
  ck('loaded state: game id is back (g68f1e0eb)', g === 'g68f1e0eb', g);

  ck('no page errors', errs.length === 0, errs);
  await b.close(); srv.close();
  const n = res.filter(x => !x).length;
  console.log(n ? 'FAILED ' + n + ' of ' + res.length : 'all ' + res.length + ' ok');
  process.exit(n ? 1 : 0);
});
