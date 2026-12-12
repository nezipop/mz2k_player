// zip_test.js -- opening a .zip (2026-12-05): the files inside open as if chosen one by one.
//   Zips made here (stored and deflate, a Shift_JIS name, a folder, __MACOSX and a read-me alongside):
//   - a disk game: in drive 1, the read-me / Mac files ignored, the game runs
//   - two disks: drives 1 and 2 in the order of the names; a tape zip: the tape
//   - a drive's 入れる with a zip of a disk and a tape: only the disk
//   - nothing to open / a broken zip: says so
//   node test/zip_test.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const { chromium } = require(['/opt/node-tools/node_modules/playwright', '/opt/npm-tools/node_modules/playwright'].find(x => fs.existsSync(x)));
const root = path.join(__dirname, '..', 'web'); const types = { '.html': 'text/html', '.js': 'text/javascript' };
// a zip: entries [{ name (Buffer or string), data (Buffer or null for a folder), deflate, utf8 }]
function crc32(b) { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; } return ~c >>> 0; }
function mkzip(entries) {
  const loc = [], cen = []; let off = 0;
  for (const e of entries) {
    const name = Buffer.isBuffer(e.name) ? e.name : Buffer.from(e.name), data = e.data || Buffer.alloc(0);
    const comp = e.deflate ? zlib.deflateRawSync(data) : data, crc = crc32(data), flags = e.utf8 ? 0x800 : 0, method = e.deflate ? 8 : 0;
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(flags, 6); h.writeUInt16LE(method, 8);
    h.writeUInt32LE(crc, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(flags, 8); c.writeUInt16LE(method, 10);
    c.writeUInt32LE(crc, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(off, 42);
    loc.push(h, name, comp); cen.push(c, name); off += 30 + name.length + comp.length;
  }
  const cd = Buffer.concat(cen), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...loc, cd, end]);
}
const D = n => fs.readFileSync(path.join(root, 'demo', n));
const sjis = Buffer.from([0x83, 0x8a, 0x81, 0x5b, 0x83, 0x78, 0x83, 0x8b, 0x2e, 0x64, 0x38, 0x38]);   // "リーベル.d88" in Shift_JIS
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html')); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port, errs = []; let fails = 0;
  const ck = (n, ok, d) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' (' + d + ')' : '')); if (!ok) fails++; };
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  const p = await b.newPage({ viewport: { width: 1000, height: 900 } }); p.on('pageerror', e => errs.push(String(e)));
  await p.goto(`http://127.0.0.1:${port}/`); await p.waitForTimeout(600);
  const names = () => p.evaluate(() => [...document.querySelectorAll('#drives .row .name')].map(e => e.textContent));
  const tape = () => p.textContent('#tapeName');
  const open = async (name, buf) => { await p.setInputFiles('#file', { name, mimeType: 'application/zip', buffer: buf }); await p.waitForTimeout(800); };
  const dlg = async () => { const v = await p.isVisible('#dlg'), t = v ? await p.textContent('#dlgText') : ''; if (v) await p.click('#dlgBtns button:text-is("OK"), #dlgBtns button:last-child'); return t; };
  // 1 a disk game, deflated, with a Shift_JIS name, a folder, a read-me and the Mac's files
  await open('game.zip', mkzip([{ name: 'game/', data: null }, { name: Buffer.concat([Buffer.from('game/'), sjis]), data: D('LIEBEL.d88'), deflate: true },
    { name: 'game/readme.txt', data: Buffer.from('hello'), deflate: true }, { name: '__MACOSX/game/._x.d88', data: Buffer.from('junk') }]));
  let n = await names();
  ck('disk zip: in drive 1, Shift_JIS name read', n[0] === 'リーベル.d88', JSON.stringify(n));
  ck('disk zip: read-me / Mac files not opened', n.filter(x => x && x !== 'なし' && x !== '空').length === 1 && !(await tape()).includes('readme'), JSON.stringify(n) + ' tape ' + await tape());
  await p.mouse.click(500, 300); await p.waitForTimeout(3000);
  ck('disk zip: the game boots', await p.evaluate(() => window.mz && window.mz.gameId === 'g2c333eaf'), await p.evaluate(() => window.mz && window.mz.gameId));
  // 2 two disks (stored), in the order of their names whatever the order in the archive
  //   (the drives emptied first: as with chosen files, disks go into the free drives)
  for (let k = 0; k < 4; k++) { const bt = await p.$('#drives .row button:text-is("出す"):not([disabled])'); if (!bt) break; await bt.click(); await p.waitForTimeout(200); }
  await p.waitForTimeout(300);
  await open('two.zip', mkzip([{ name: 'DISK2.d88', data: D('WIREGATE.d88') }, { name: 'DISK1.d88', data: D('XELABLADE.d88'), deflate: true }]));
  n = await names(); ck('two disks: DISK1 in drive 1, DISK2 in drive 2', n[0] === 'DISK1.d88' && n[1] === 'DISK2.d88', JSON.stringify(n));
  // 3 a tape zip
  await open('tape.zip', mkzip([{ name: 'ZEROLINE.mzt', data: D('ZEROLINE.mzt'), deflate: true, utf8: true }]));
  ck('tape zip: the tape goes in', (await tape()).includes('ZEROLINE'), await tape());
  // 4 a drive's 入れる (drive 2) with a disk and a tape inside: only the disk, into drive 2
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#drives .row:nth-child(2) button:text-is("入れる")')]);
  await fc.setFiles({ name: 'both.zip', mimeType: 'application/zip', buffer: mkzip([{ name: 'T.mzt', data: D('TANUKI_TUMBLE.mzt') }, { name: 'LIMIT.d88', data: D('LIMITOVER.d88'), deflate: true }]) });
  await p.waitForTimeout(800);
  n = await names(); ck('drive 2 入れる: only the disk, in drive 2', n[1] === 'LIMIT.d88' && !(await tape()).includes('T.mzt'), JSON.stringify(n) + ' tape ' + await tape());
  // 5 nothing to open; broken
  await open('docs.zip', mkzip([{ name: 'manual.pdf', data: Buffer.from('%PDF') }]));
  ck('nothing to open: says so', /開けるファイル/.test(await dlg()));
  const z = mkzip([{ name: 'A.d88', data: D('XELABLADE.d88') }]);
  await open('cut.zip', z.subarray(0, 4000));
  ck('a cut zip: says so', /ZIP/.test(await dlg()));
  ck('no page errors', !errs.length, errs.join(' | '));
  await b.close(); srv.close(); console.log(fails ? fails + ' FAIL' : 'all ok'); process.exit(fails ? 1 : 0);
});
