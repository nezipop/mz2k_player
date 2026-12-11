// ipl_kind_test.js -- which IPL ROM (ui.js iplKind, 2026-12-01): by the code first (F6h / F7h written and port A resting
//   at FFh = MZ-2000 / MZ-2200; neither and port A at 12h = MZ-80B), then by the menu text.  A user's own MZ-2200 IPL
//   (changed to boot an SD card board without '/') went to the MZ-80B row when only the text was looked at.  Also: an
//   IPL changed to try the MZ-1R12 without '/' (0069h JP Z,0617h -> JP 0617h) still boots normally without one.
//   node test/ipl_kind_test.js   (needs rom/IPL.ROM, rom2200/IPL.ROM, rom80b/IPL.rom where present)
'use strict';
const fs = require('fs'), path = require('path');
const { MZ } = require('../web/js/mz.js');
const R = path.join(__dirname, '..');
const src = fs.readFileSync(R + '/web/js/ui.js', 'utf8');
const iplKind = eval('(' + src.match(/function iplKind\(bytes\) \{[\s\S]*?\n  \}\n/)[0].replace('function iplKind', 'function') + ')');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!c) bad++; };
const rd = f => fs.existsSync(R + '/' + f) ? Buffer.from(fs.readFileSync(R + '/' + f)) : null;
const put = (b, from, to) => { const s = Buffer.from(b), i = s.indexOf(Buffer.from(from)); if (i >= 0) Buffer.from(to).copy(s, i); return s; };
const r0 = rd('rom/IPL.ROM'), r2 = rd('rom2200/IPL.ROM'), r8 = rd('rom80b/IPL.rom');
if (r0) ok('MZ-2000 IPL', iplKind(r0) === 'ipl');
if (r2) {
  ok('MZ-2200 IPL', iplKind(r2) === 'ipl');
  ok('MZ-2200 IPL with the MZ-80B menu text', iplKind(put(r2, 'Floppy disk    ', 'Floppy diskette')) === 'ipl');
  ok('MZ-2200 IPL with no menu text', iplKind(put(r2, 'F:Floppy disk', 'XXXXXXXXXXXXX')) === 'ipl');
  const p = Buffer.from(r2); p[0x69] = 0xC3; ok("MZ-2200 IPL that tries the MZ-1R12 without '/'", iplKind(p) === 'ipl');
  const mz = new MZ({ model: 'mz2200', seed: 1, ipl: p }); mz.fdc.insert(0, fs.readFileSync(R + '/test/disks/PLANETEST.d88'), 'p'); mz.run(4e6 * 3);
  ok("  ... boots the disk when there is no MZ-1R12", !mz.iplMode);
  const img = new Uint8Array(32768).fill(0xff); img.set([0x00, 0x3E, 0x4F, 0x32, 0x00, 0x90, 0x18, 0xFE]);
  const m2 = new MZ({ model: 'mz2200', seed: 1, ipl: p, sram: img }); m2.fdc.insert(0, fs.readFileSync(R + '/test/disks/PLANETEST.d88'), 'p'); m2.run(4e6 * 3);
  ok("  ... boots the MZ-1R12 (first byte 00h) with no key", !m2.iplMode && m2.ram[0x9000] === 0x4F);
}
if (r8) {
  ok('MZ-80B IPL', iplKind(r8) === 'ipl80b');
  ok('MZ-80B IPL with the MZ-2000 menu text', iplKind(put(r8, 'Floppy diskette', 'Floppy disk    ')) === 'ipl80b');
}
ok('2 KB of zeros: not known (asked)', iplKind(new Uint8Array(2048)) === null);
console.log(bad ? bad + ' FAILED' : 'IPL KIND OK');
