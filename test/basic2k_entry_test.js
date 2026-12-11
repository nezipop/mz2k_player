// basic2k_entry_test.js -- the monitor entries machine code calls, 2K BASIC against MZ-1Z001 (rom/BASIC.mzt, not shipped):
//   08B5h (a character as it is), 08C6h PRNT, 0A2Eh LETNL, 0CEEh CLS, 0500h (4 s), 06A4h GETL (the buffer, A), each called with SP = DEFFh
//   (under the V-RAM window: GOLGO 13 does), and the scrolling area POKEd at 000Bh / 000Ch.  Found with GOLGO 13 (2026-12-03)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'OK   ' : 'NG   ') + m); };
const boots = [() => require(R + '/basic2k/probe/h.js').boot('BASIC.mzt'), () => require(R + '/basic2k/probe/h2k.js').boot(R + '/basic2k/out/2KBASIC.mzt')];
const ready = h => { for (let i = 0; i < 80 && !/Ready\s*\.?$/.test(h.scr().trimEnd()); i++) h.sec(0.25); };
const go = (h, l, s) => { h.type(l + '\r'); h.sec(s || 1); ready(h); };
// CALL target with A = a and SP = DEFFh; A comes back at 9100h
const call = (h, target, a) => { const c = [0xED, 0x73, 0x20, 0x91, 0x31, 0xFF, 0xDE, 0x3E, a, 0xCD, target & 255, target >> 8, 0x32, 0x00, 0x91, 0xED, 0x7B, 0x20, 0x91, 0xC9];
  c.forEach((b, i) => h.mz.ram[0x9000 + i] = b); go(h, 'USR($9000)', 2); };
const shot = h => h.scr().split('\n').map(x => x.trimEnd()).filter(x => x.trim() && x.trim() !== '.' && !/^\.+$|\*\*|Bytes|interpreter|Copyright|nezipop/.test(x.trim())).join('|') + ' CSRX ' + h.hex(0x11d1, 1);
const same = (name, f) => { const r = boots.map(b => { const h = b(); ready(h); return f(h); }); ok(r[0] === r[1], name + (r[0] === r[1] ? '' : (() => { let i = 0; while (i < r[0].length && r[0][i] === r[1][i]) i++; return '\n  real ...' + r[0].slice(Math.max(0, i - 30), i + 40) + '\n  ours ...' + r[1].slice(Math.max(0, i - 30), i + 40); })())); };
for (const [n, t, a] of [['08B5h raw char', 0x8B5, 0x58], ['08B5h raw code 0Dh', 0x8B5, 0x0D], ['08B5h raw code 01h', 0x8B5, 0x01], ['08C6h PRNT', 0x8C6, 0x41], ['0A2Eh LETNL', 0xA2E, 0], ['0CEEh CLS', 0xCEE, 0]])
  same(n + ' with SP = DEFFh', h => { go(h, 'PRINT "ABCDEF";'); call(h, t, a); return shot(h) + (t === 0x8B5 ? ' A ' + h.hex(0x9100, 1) : ''); });
same('0CEEh with the area POKEd (000Bh = 14)', h => { h.mz.ram[0x0B] = 14; call(h, 0xCEE, 0); return shot(h); });
same('0500h: all registers kept', h => { const c = [0x01, 0x34, 0x12, 0x11, 0x78, 0x56, 0x21, 0xBC, 0x9A, 0x3E, 0x2A, 0xCD, 0x00, 0x05, 0x32, 0, 0x91, 0x22, 1, 0x91, 0xED, 0x43, 3, 0x91, 0xED, 0x53, 5, 0x91, 0xC9];
  c.forEach((b, i) => h.mz.ram[0x9000 + i] = b); go(h, 'USR($9000)', 6); return h.hex(0x9100, 7); });
same('GETL (SP = DEFFh): the buffer and A', h => { const c = [0xED, 0x73, 0x20, 0x91, 0x31, 0xFF, 0xDE, 0x11, 0, 0x92, 0xCD, 0xA4, 6, 0x32, 0, 0x91, 0xED, 0x7B, 0x20, 0x91, 0xC9];
  c.forEach((b, i) => h.mz.ram[0x9000 + i] = b); for (let i = 0; i < 64; i++) h.mz.ram[0x9200 + i] = 0x55;
  h.type('USR($9000)\r'); h.sec(1); h.type('AB\r'); h.sec(2); ready(h); return h.hex(0x9200, 56) + ' A ' + h.hex(0x9100, 1); });
// 00B1h: the monitor's entry (MON's L jumps to a file's start address when the body is in: JIKEN's machine code names 00B1h)
same('J 00B1 in MON: "*" and the prompt keeps working', h => { h.type('MON\r'); h.sec(1); h.type('J\r'); h.sec(1); h.type('00B1\r'); h.sec(1.5); const a = shot(h); h.type('M\r'); h.sec(1); h.type('C000\r'); h.sec(1); return a + ' ## ' + shot(h); });
same('USR($00B1) from BASIC: the monitor', h => { h.type('USR($00B1)\r'); h.sec(2); return shot(h); });
same('then J 1300 goes back to BASIC', h => { h.type('A=7\r'); h.sec(0.5); h.type('MON\r'); h.sec(1); h.type('J\r'); h.sec(1); h.type('00B1\r'); h.sec(1); h.type('J\r'); h.sec(1); h.type('1300\r'); h.sec(1.5); h.type('PRINT A\r'); h.sec(1); return shot(h); });
console.log(bad ? bad + ' DIFFERENT' : 'BASIC2K ENTRY OK');
process.exit(bad ? 1 : 0);
