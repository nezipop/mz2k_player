// basic2k_input_test.js -- 2K BASIC against MZ-1Z001 (rom/BASIC.mzt, the reference; not shipped): INPUT (prompt, "? ",
//   several variables on one line or asked again, strings with and without quotes, a bad number = Error 4, arrays)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js');
const cases = [[['10 INPUT A:PRINT A*2'], ['5\r']], [['10 INPUT "VAL";A,B$:PRINT A;B$'], ['7,XY\r']], [['10 INPUT A,B:PRINT A;B'], ['1\r', '2\r']], [['10 INPUT A:PRINT A'], ['X\r']], [['10 INPUT A$:PRINT A$;"|"'], ['  HI THERE\r']], [['10 INPUT "Q";A$:PRINT A$'], ['"A,B"\r']], [['10 DIM A(2):INPUT A(1):PRINT A(1)'], ['-3.5\r']]];
let bad = 0;
for (const [prog, inp] of cases) {
  const o = [];
  for (const h of [real.boot(), ours.boot()]) {
    for (const l of prog) { h.type(l + '\r'); h.sec(0.5); }
    h.type('RUN\r'); h.sec(1); for (const s of inp) { h.type(s); h.sec(0.6); } h.sec(1);
    const L = h.scr().split('\n'); let i = -1; L.forEach((x, k) => { if (x.trim() === 'RUN') i = k; });
    o.push(L.slice(i + 1).filter(x => x.trim() && x.trim() !== '.').map(x => x.replace(/\.$/, '').trimEnd()).join(' | '));
  }
  if (o[0] !== o[1]) { bad++; console.log('DIFF', prog.join(' / '), '\n  real', o[0], '\n  2K  ', o[1]); } else console.log('OK  ', prog.join(' / '), ' ', o[0]);
}
console.log(bad ? 'BASIC2K INPUT DIFFERENT' : 'BASIC2K INPUT OK');
