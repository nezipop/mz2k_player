// basic2k_arith_test.js -- + - * / against MZ-1Z001 (rom/BASIC.mzt, not shipped): the 5 bytes of the result, bit for bit
//   (random pairs, seeded, the same for both), the cases around "a difference this small is 0", and what some
//   expressions print.  Functions (SIN, EXP, ^ ...) are listed apart: their own algorithms differ (basic2k/NOTES.md,
//   "本物の掛け算・割り算").
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
let seed = +(process.env.SEED || 777); const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
const N = +(process.env.N || 120);

// the first nv variables' 5 bytes each, in the order they were created
const run = (h, lines, nv) => lines.map(l => { h.type('PRINT CHR$(6);:CLR\r'); h.sec(0.3); h.type(l + '\r'); h.sec(1.0 + l.length / 50);
  if (/Error/.test(h.scr())) return 'error';
  const ram = h.mz.ram; let st = -1; for (let a = 0x545C; a < 0x545C + 200; a++) if (ram[a] === 0x41 && (ram[a + 1] === 0x20 || ram[a + 1] === 0)) { st = a; break; }
  const v = []; for (let j = 0; j < (nv || 3); j++) v.push(Buffer.from(ram.slice(st + 7 * j + 2, st + 7 * j + 7)).toString('hex')); return v.join(' '); });
const prints = (h, cmds) => cmds.map(l => { h.type('PRINT CHR$(6);\r'); h.sec(0.3); h.type(l + '\r'); h.sec(1.2 + l.length / 60);
  return h.scr().split('\n').map(x => x.trimEnd()).filter(x => x !== '' && x !== 'Ready' && x !== '.').slice(1).join(' | '); });
const num = () => { const nd = 1 + rnd(9); let d = '' + (1 + rnd(9)); for (let j = 1; j < nd; j++) d += rnd(10); const p = rnd(nd + 1); return (d.slice(0, p) || '0') + (p < nd ? '.' + d.slice(p) : ''); };

const ra = real.boot(), oa = ours.boot();
for (const op of ['+', '-', '*', '/']) {
  const lines = []; for (let i = 0; i < N; i++) lines.push('A=' + num() + ':B=' + num() + ':C=A' + op + 'B');
  const r = run(ra, lines), o = run(oa, lines); let same = 0; const diff = [];
  r.forEach((x, i) => { if (x === o[i]) same++; else diff.push(lines[i] + ' real ' + x + ' ours ' + o[i]); });
  ok('random A' + op + 'B: the same 5 bytes', same === lines.length, same + ' of ' + lines.length + (diff.length ? '  ' + diff[0] : ''));
}
// near-equal numbers: C = A + B (B tiny), D = C - A is 0 up to 62 units of the last place
{ const lines = []; for (const A of ['1', '3', '0.75', '5']) for (const n of [1, 2, 20, 31, 32, 33, 62, 63, 64, 100, 125, 126, 127, 200, 250, 251]) lines.push('A=' + A + ':B=' + n + ':FOR I=1 TO 31:B=B/2:NEXT:C=A+B:D=C-A');
  const r = run(ra, lines, 5), o = run(oa, lines, 5); let same = 0; r.forEach((x, i) => { if (x === o[i]) same++; });
  ok('C=A+B:D=C-A around the 0 limit: the same 5 bytes', same === lines.length, same + ' of ' + lines.length); }
{ const cmds = ['PRINT 0.9-9/10;0.25-1/4;-5+5', 'PRINT 1/3;2/3;1/3*3;1/10*10', 'PRINT 10/3*3;100/7*7', 'PRINT 1E10+200-1E10;1E10+500-1E10',
    'PRINT INT(0.7*10);INT(1.1*10);INT(2.3*100)', 'A=0:FOR I=1 TO 10:A=A+0.1:NEXT:PRINT A;A=1', 'N=0:FOR X=0 TO 1 STEP 0.1:N=N+1:NEXT:PRINT N',
    'PRINT 0.1+0.2;0.1+0.2=0.3;3*0.1=0.3', 'PRINT 123456.7*100;12345.67/3;7/3'];
  const r = prints(ra, cmds), o = prints(oa, cmds); let same = 0; const diff = [];
  r.forEach((x, i) => { if (x === o[i]) same++; else diff.push(cmds[i] + ' real ' + x + ' ours ' + o[i]); });
  ok('expressions print the same', same === cmds.length, same + ' of ' + cmds.length); diff.forEach(d => console.log('  ' + d)); }
{ const cmds = ['PRINT SQR(2);SIN(1);COS(1)', 'PRINT EXP(1);LOG(10);ATN(1)*4', 'PRINT 2^62;7^0.5;2^0.5', 'PRINT TAN(1);LN(2);SQR(10)'];
  const r = prints(ra, cmds), o = prints(oa, cmds); r.forEach((x, i) => console.log((x === o[i] ? 'same ' : 'DIFF ') + cmds[i] + '  real ' + x + (x === o[i] ? '' : '  ours ' + o[i]))); }
console.log(bad ? 'BASIC2K ARITH FAILED' : 'BASIC2K ARITH OK'); process.exit(bad ? 1 : 0);
