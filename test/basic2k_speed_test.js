// basic2k_speed_test.js -- how fast 2K BASIC runs against MZ-1Z001 (rom/BASIC.mzt, not shipped): the time of each small
//   program on both, and the ratio.  Fails only when 2K BASIC is far off (slower than 2.5 times, or faster than 0.5 times)
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
const P = ['10 FOR I=1 TO 1000:NEXT', '--', '10 FOR I=1 TO 1000:A=A+1:NEXT', '--', '10 FOR I=1 TO 500:A=I*3.7/1.3:NEXT', '--', '10 I=0', '20 I=I+1:IF I<300 GOTO 20', '--',
  '10 FOR I=1 TO 100:PRINT I;:NEXT', '--', '10 FOR I=1 TO 200:A=SIN(I):NEXT', '--', '10 FOR I=1 TO 300:A$=STR$(I)+"X":NEXT', '--', '10 FOR I=1 TO 300:A=PEEK(I):POKE 40000,A:NEXT', '--',
  '10 FOR I=1 TO 200:GOSUB 20:NEXT:END', '20 RETURN', '--', '10 FOR I=1 TO 300:IF A=1 THEN 20', '20 NEXT', '--', '10 FOR I=1 TO 100:SET I,I:NEXT', '--',
  '10 FOR I=1 TO 200:A=SQR(I)+INT(I/3):NEXT', '--', '10 FOR I=1 TO 200:A$=MID$("ABCDEF",2,3):B=LEN(A$):NEXT'];
const out = cp.execFileSync('node', [R + '/basic2k/probe/bench.js', ...P], { encoding: 'utf8', maxBuffer: 1 << 24 });
let bad = 0;
for (const l of out.trim().split('\n')) { const m = l.match(/x([\d.]+)/), r = m ? +m[1] : 0; const ok = r >= 0.5 && r <= 2.5; console.log((ok ? 'OK   ' : 'FAIL ') + l); if (!ok) bad++; }
console.log(bad ? bad + ' FAILED' : 'BASIC2K SPEED OK');
process.exit(bad ? 1 : 0);
