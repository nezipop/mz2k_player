// basic2k_cspeed_test.js -- how fast 2K COLOR BASIC draws against MZ-1Z002 (rom/BASIC_1Z002.mzt, not shipped): BOX (edge,
//   filled, narrow), PAINT (GN, GH), CIRCLE (on the screen, off it, GH).  2K waits so as to take as long as MZ-1Z002
//   (measured: colour.asm's PDGN.., BDH0.., CDSTEP..).  Fails when off by more than 15 %.  Arcs (marked ARC): still slower
//   (their set-up's SIN and COS), so only at most 2.1 times
'use strict';
const fs = require('fs'), path = require('path'), cp = require('child_process');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC_1Z002.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASICC.mzt')) { console.log('skipped'); process.exit(0); }
const P = ['10 FOR I=1 TO 10:BOX 0,0,300,190:NEXT', '--', '10 FOR I=1 TO 10:BOX[1,W1] 0,0,300,190:NEXT', '--', '10 FOR I=1 TO 10:BOX 0,0,300,99,F:NEXT', '--',
  '10 FOR I=1 TO 10:BOX 0,0,30,99,F:NEXT', '--', '10 FOR I=1 TO 4:BOX[1] 0,0,300,190,F2:NEXT', '--', '10 BOX 0,0,301,101:PAINT 1,1', '--',
  '10 CONSOLE GH:BOX 0,0,601,101:PAINT 1,1', '--', '10 CIRCLE 160,100,80:CIRCLE 160,100,40:LINE 0,0,319,199:PAINT[6]10,100', '--',
  '10 FOR I=1 TO 10:CIRCLE 160,100,90:NEXT', '--', '10 CIRCLE 160,100,1000', '--', '10 CONSOLE GH:FOR I=1 TO 10:CIRCLE 320,100,90:NEXT', '--',
  '10 FOR I=1 TO 10:CIRCLE 160,100,80,.3:NEXT', '--', '10 REM ARC', '10 FOR I=1 TO 20:CIRCLE 160,100,20,1,.3,.35:NEXT', '--',
  '10 REM ARC', '10 FOR I=1 TO 20:CIRCLE 160,100,80,1,.3,1.1:NEXT', '--', '10 REM ARC', '10 FOR I=1 TO 10:CIRCLE 160,100,80,.5,5,1,O:NEXT'];
const out = cp.execFileSync('node', [R + '/basic2k/probe/benchc.js', ...P], { encoding: 'utf8', maxBuffer: 1 << 24 });
let bad = 0;
for (const l of out.trim().split('\n')) { const m = l.match(/x([\d.]+)/), r = m ? +m[1] : 0; const ok = /ARC/.test(l) ? r <= 2.1 : r >= 0.85 && r <= 1.15; console.log((ok ? 'OK   ' : 'FAIL ') + l); if (!ok) bad++; }
console.log(bad ? bad + ' FAILED' : 'BASIC2K COLOR SPEED OK');
process.exit(bad ? 1 : 0);
