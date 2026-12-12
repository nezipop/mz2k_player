// basic2k_print_test.js -- 2K BASIC against MZ-1Z001 (rom/BASIC.mzt, the reference; not shipped): the same immediate
//   lines (PRINT of numbers and strings, variables, errors) must print the same.   node test/basic2k_print_test.js [lines...]
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('no rom/BASIC.mzt or basic2k/out/2KBASIC.mzt: skipped'); process.exit(0); }
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js');
const LINES = process.argv.length > 2 ? process.argv.slice(2) : [
  'PRINT 1/3', 'PRINT 2/3', 'PRINT 1E10', 'PRINT 123456789', 'PRINT 12345678', 'PRINT 1E-10', 'PRINT .1+.2', 'PRINT -5;7',
  'PRINT 1E38*10', 'PRINT 1/0', 'PRINT INT(-1.5)', 'PRINT 100000000', 'PRINT 0.001', 'PRINT 0.01', 'PRINT 0.0999', 'PRINT 1.5E-5',
  'PRINT 9999999.9', 'PRINT 10/4', 'PRINT 99999999', 'PRINT 1E18', 'PRINT 1E19', 'PRINT 1E-19', 'PRINT 1E-20', 'PRINT 2^62',
  'PRINT 1.234567891', 'PRINT 1.23456785', 'PRINT 0.123456785', 'PRINT 1E8-1', 'PRINT 1E-2/3', 'PRINT CHR$(6);:PRINT STRING$("X",60):CURSOR 0,0:PRINT 5;TAB(8);"Q";TAB(45);"R":PRINT "Z";"AB","C"', 'PRINT -1E9', 'PRINT 123.456E2',
  'PRINT 2E', 'PRINT 1E+3', 'PRINT (1=1);(1=2);(2>1)', 'ABC=1:PRINT ABD', 'A1=5:PRINT A1;A', 'PRINT -2^2', 'PRINT 2^-1', 'PRINT 2*-3',
  'PRINT 10-2-3', 'PRINT "A"<"B";"AB"="AB"', 'PRINT "X"+"Y"', 'PRINT 1,2,3', 'PRINT 1;"A";2', 'PRINT 3+', 'PRINT (1', 'PRINT A$+1',
  'PRINT 5/2*2', 'PRINT -(3)', 'A$="HELLO":B$=A$+"!":PRINT B$;LEN(B$)', 'X=3:Y=X*X+1:PRINT Y', 'PRINT ABS(-3.5);SGN(-2);SGN(0);INT(3.9)',
  'PRINT 1<>2;1><1;2=<2;3>=4;"B">"A"', 'PRINT 7/7;3*1/3;1-1E-9', 'PRINT 255*256+255', 'PRINT 0.5^2', 'PRINT 3^4', 'PRINT 10^-2',
  'PRINT .5;-.5;5E-3;-5E-3', 'PRINT 1234.5678', 'PRINT 65535', 'PRINT 1E7', 'PRINT 1E8', 'PRINT 0.1', 'PRINT 1/7', 'PRINT 22/7*7',
  'PRINT SQR(2);SQR(4);SQR(9);SQR(.25)', 'PRINT ATN(1)', 'PRINT EXP(1);EXP(0);EXP(-1);EXP(10)', 'PRINT LN(2);LN(1);LOG(100);LOG(2)', 'PRINT 2^3;2^.5;3^2;10^2;2^10', 'PRINT ATN(-.5)', 'PRINT SQR(-1)', 'PRINT LN(0)', 'PRINT LN(-1)', 'PRINT EXP(44)', 'PRINT EXP(43)', 'PRINT 0^0;0^2;(-2)^2', 'PRINT (-8)^(1/3)', 'PRINT RND(0);RND(1)', 'PRINT RND(1);RND(1);RND(1);RND(1)', 'FOR I=1 TO 60:R=RND(1):NEXT:PRINT R;RND(1)', 'PRINT COS(1);TAN(1);COS(-5);ATN(10)',
];
// Known differences (basic2k/NOTES.md): the real ^ (its own algorithm, unknown), and the 8th digit shown of a 9-digit
//   number ending in 5.  These print DIFF but do not fail; any other difference fails.
const KNOWN = ['PRINT 2^62', 'PRINT 1.23456785', 'PRINT 0.123456785'];
let bad = 0, known = 0;
const run = (h, l) => { h.type(l + '\r'); h.sec(0.8); const L = h.scr().split('\n'); let i = -1; L.forEach((x, k) => { if (x.trim() === l.trim() || (l.length > 38 && x.startsWith(l.slice(0, 38)))) i = k; }); return L.slice(i + 1).filter(x => x.trim() && x.trim() !== 'Ready' && x.trim() !== '.').map(x => x.replace(/\.$/, '')).join(' | '); };
const a = real.boot(), b = ours.boot();
for (const l of LINES) {
  const ra = run(a, l), rb = run(b, l);
  if (ra !== rb) { if (KNOWN.includes(l)) known++; else bad++; console.log((KNOWN.includes(l) ? 'DIFF (known) ' : 'FAIL DIFF ') + JSON.stringify(l) + '\n  real ' + JSON.stringify(ra) + '\n  2K   ' + JSON.stringify(rb)); }
  if (/CHR\$\(6\)/.test(l)) continue;
  if (a.mz.ram[0x11d2] > 18) { a.type('PRINT CHR$(6);\r'); a.sec(0.3); }
  if (b.mz.ram[0x11d2] > 18) { b.mz.ram.fill(0, 0, 0); b.type('NEW\r'); b.sec(0.2); }
}
console.log((LINES.length - bad - known) + ' / ' + LINES.length + ' the same (' + known + ' known differences)', bad ? 'BASIC2K PRINT FAILED' : 'BASIC2K PRINT OK');
process.exit(bad ? 1 : 0);
