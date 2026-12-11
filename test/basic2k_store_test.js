// basic2k_store_test.js -- 2K BASIC against MZ-1Z001 (rom/BASIC.mzt, the reference; not shipped): the same lines typed
//   into both must leave the same bytes in the program area (codes, links, line order, replacing and deleting lines),
//   and LIST must show the same.   node test/basic2k_store_test.js   (needs rom/BASIC.mzt and basic2k/out/2KBASIC.mzt)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('no rom/BASIC.mzt or basic2k/out/2KBASIC.mzt: skipped'); process.exit(0); }
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
const prog = m => { let p = 0x545c, o = []; for (let k = 0; k < 2000 && (m[p] | m[p + 1] << 8); k++) { const n = m[p] | m[p + 1] << 8; o.push(Array.from(m.slice(p, n), x => x.toString(16).padStart(2, '0')).join(' ')); p = n; } return o; };
const listed = b => { const L = b.scr().split('\n').map(l => l.trim()); let i = -1; L.forEach((l, k) => { if (l.startsWith('LIST')) i = k; }); return L.slice(i + 1).filter(l => l && l !== 'Ready' && l !== '.'); };
const sets = {
  'tokens and spaces': ['10 PRINT "Hi";A$', '15 X=SIN(1)+LEFT$(A$,1)', '20 GOTO 10', '30 IF A>=B THEN 20:REM PRINT TO', '40 DATA 1,PRINT:TOTAL=1', '50   ?A,B;C', '60 FOR I=1TO10STEP2:NEXT', '70 A=B><C:B=C<>D:C=D=<E:D=E<=F:E=F=>G:F=G>=H:G=H>I:H=I<J', '80 POSITION 1,2:X=POS:Y=CSRH:Z=POSV', '90 print lower', '100 A$=CHARACTER$(1,2)+STRING$("*",3)+SPACE$(2)', '110 DEF FNA(X)=X*2:DEF KEY(1)="A":X=USR($1200)', '120 PRINT/T A:INPUT/T B:PRINT/P C:X=INP@(3):OUT@4,5', '130 CONSOLE 0,25,0,40:CURSOR 1,2:GRAPH I1:LINE 1,2,3,4:PATTERN 1,"A"'],
  'replace and delete': ['30 C', '10 A', '20 B', '40 D', '20 BB', '10', '25 X', '5 Y', '40', '1 1:DATA 1,"A:B":PRINT 2'],
  'line numbers': ['65535 REM', '1 0 REM', '9 9 9 REM'],
};
for (const name in sets) {
  const a = real.boot(), b = ours.boot();
  for (const l of sets[name]) { a.type(l + '\r'); a.sec(0.5); b.type(l + '\r'); b.sec(0.5); }
  const pa = prog(a.mz.ram), pb = prog(b.mz.ram);
  const diff = pa.findIndex((x, i) => x !== pb[i]);
  ok(name + ': the program bytes', pa.length === pb.length && diff < 0, diff >= 0 ? 'line ' + diff + ': real ' + pa[diff] + ' / 2K ' + pb[diff] : pa.length + ' lines');
  a.type('LIST 50-80\r'); a.sec(2); b.type('LIST 50-80\r'); b.sec(2);
  const la = listed(a), lb = listed(b);
  ok(name + ': LIST', la.join('|') === lb.join('|'), la.join('|') === lb.join('|') ? '' : '\n  real ' + la.join('|') + '\n  2K   ' + lb.join('|'));
}
console.log(bad ? bad + ' FAILED' : 'BASIC2K STORE OK');
process.exit(bad ? 1 : 0);
