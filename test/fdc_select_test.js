// fdc_select_test.js -- DCh bit 2 selects the drive (2026-12-12): with 80h (the motor only) or 00h no drive is selected and
//   the FDC shows NOT READY; with 84h + number the drive is there.  Disk Hu-BASIC (MZ-2000 version) turns the motor on
//   with 80h and waits for "not ready" (6FF1h-7023h), then selects 84h + number and waits for ready (7032h-7051h); before,
//   READY was always there and it hung on its first disk access (RUN "Start up.Bas").  The ports are inverted on the MZ:
//   a program writes and reads the complement, as here.
//   node test/fdc_select_test.js
'use strict';
const fs = require('fs'), path = require('path');
const { FDC } = require('../web/js/fdc.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const d88 = new Uint8Array(fs.readFileSync(path.join(__dirname, '..', 'web', 'demo', 'XELABLADE.d88')));
const f = new FDC(d88); let t = 0; f.now = () => t;
const rd = p => f.inp(p), wr = (p, v) => f.out(p, v);
const ready = () => (rd(0xD8) & 0x80) !== 0;   // what the program sees: bit 7 = 1 while READY (NOT READY inverted)
ok(ready(), 'before any DCh write: the drive is there (the IPL done without the ROM, old states)');
// Hu-BASIC's motor on: OUT (DCh),80h; the data register is there (5Ah back); wait while READY
wr(0xDC, 0x80); wr(0xDB, 0x5A);
ok(rd(0xDB) === 0x5A, 'data register: 5Ah written, 5Ah read');
ok(!ready(), 'DCh 80h (motor, no drive selected): NOT READY (Hu-BASIC\'s wait ends)');
// select drive 0: 84h; wait for READY; read record 0
wr(0xDC, 0x84);
ok(ready(), 'DCh 84h (drive 1 selected): READY');
wr(0xDD, 0xFF); wr(0xD9, 0xFF); wr(0xDA, ~1 & 0xff); wr(0xD8, ~0x80 & 0xff);   // side as record 0, track 0, sector 1, read sector
t += 100000;
let n = 0, first = null; for (let i = 0; i < 300; i++) { const s = ~rd(0xD8) & 0xff; if (s & 2) { const b = rd(0xDB); if (first === null) first = b; n++; } else if (!(s & 1)) break; }
ok(n === 256 && first === (f.record(0, 0)[0]), 'selected: a sector is read (' + n + ' bytes, first ' + (first === null ? '-' : first.toString(16)) + 'h, as record 0)');
wr(0xDC, 0x00);
ok(!ready(), 'DCh 00h (motor off, nothing selected): NOT READY');
wr(0xD8, ~0x80 & 0xff);
ok((~rd(0xD8) & 0x80) && !(~rd(0xD8) & 2), 'a read command with no drive selected: NOT READY, no data');
wr(0xDC, 0x85);
ok(!ready(), 'DCh 85h (drive 2 selected, empty): NOT READY');
wr(0xDC, 0x84);
ok(ready(), 'DCh 84h again: READY');
console.log(bad ? 'FDC SELECT: ' + bad + ' FAILED' : 'FDC SELECT OK');
process.exit(bad ? 1 : 0);
