// basic2k_graph_test.js -- 2K BASIC's screen and graphics statements against MZ-1Z001 (rom/BASIC.mzt, not shipped):
//   the three G-RAM pages, F6h / F7h and the text screen the same after the same lines (CONSOLE, CURSOR, GRAPH, SET,
//   RESET, LINE, BLINE, POSITION, PATTERN, POINT, POSH, POSV, CSRH, CSRV; random lines made here, the same for both)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
let seed = +(process.env.SEED || 12345); const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >>> 16) % n; };
const run = (lines, wait) => {
  const res = [];
  for (const h of [real.boot(), ours.boot()]) {
    h.type('NEW\r'); h.sec(0.5);
    for (const l of lines) { h.type(l + '\r'); h.sec((wait || 0.3) + l.length / 40); }
    h.type('RUN\r'); h.sec(1);
    for (let i = 0; i < 240 && !/Ready\s*\.?\s*$/.test(h.scr().trimEnd()); i++) h.sec(0.5);
    res.push({ g: h.mz.gram.map(p => Buffer.from(p).toString('hex')).join(''), f6: h.mz.f6, f7: h.mz.f7, s: h.scr(), pa: h.mz.pa });
  }
  return res;
};
const same = (name, r) => {
  ok(name + ': G-RAM the same', r[0].g === r[1].g, (r[0].g.match(/[1-9a-f]/g) || []).length + ' digits set; ' + r[0].s.split('\n').filter(x => x.trim()).slice(-2).join(' | '));
  ok(name + ': F6h, F7h, port A the same', r[0].f6 === r[1].f6 && r[0].f7 === r[1].f7 && r[0].pa === r[1].pa, [r[0].f6, r[0].f7, r[0].pa] + ' / ' + [r[1].f6, r[1].f7, r[1].pa]);
  const d = r[0].s.split('\n').map((x, i) => [x, r[1].s.split('\n')[i]]).filter(([a, b]) => a !== b && !/^\.?$/.test(a + b));
  ok(name + ': the screen the same', !d.length, d.length ? JSON.stringify(d[0]) : '');
};
const pt = (w, h) => (rnd(8) ? rnd(w) : rnd(w + 40)) + ',' + (rnd(8) ? rnd(h) : rnd(h + 30));
for (const mode of ['GN', 'GH']) {
  const w = mode === 'GN' ? 320 : 640, L = ['10 CONSOLE ' + mode + ':GRAPH I1,O123'];
  let n = 20;
  for (let i = 0; i < 40; i++) {
    const k = rnd(8), p = 1 + rnd(3);
    let s = 'GRAPH I' + p + ':';
    if (k === 0) s += 'SET ' + pt(w, 200) + ':RESET ' + pt(w, 200);
    else if (k === 1 || k === 2) s += 'LINE ' + pt(w, 200) + ',' + pt(w, 200) + (rnd(2) ? ',' + pt(w, 200) : '');
    else if (k === 3) s += 'BLINE ' + pt(w, 200) + ',' + pt(w, 200);
    else if (k === 4) { const m = (1 + rnd(24)) * (rnd(2) ? 1 : -1); let t = ''; for (let j = 0, c = rnd(12); j < c; j++) t += '+CHR$(' + rnd(256) + ')'; s += 'POSITION ' + rnd(w) + ',' + rnd(200) + ':PATTERN ' + m + ',""' + t; }
    else if (k === 5) s += 'A=A+POINT(' + rnd(w) + ',' + rnd(200) + ')*' + (1 + rnd(9)) + ':B=B+POSH+POSV';
    else if (k === 6) s += rnd(4) ? 'GRAPH O' + rnd(4) + rnd(4) : 'GRAPH F:GRAPH O' + p;
    else s += 'LINE ' + pt(w, 200) + ',' + pt(w, 200) + ':BLINE ' + pt(w, 200) + ',' + pt(w, 200);
    L.push(n + ' ' + s); n += 10;
  }
  L.push(n + ' PRINT A;B;POSH;POSV');
  if (process.env.BISECT === mode) {
    let lo = 1, hi = L.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; const r = run(L.slice(0, m + 1)); if (r[0].g === r[1].g) lo = m + 1; else hi = m; }
    console.log('first different line: ' + L[lo]); console.log(L.slice(0, lo).join('\n'));
  }
  same(mode + ' random graphics', run(L));
}
// the text screen: scrolling area, 80 columns, reverse, cursor moves
same('CONSOLE / CURSOR', run(['10 DIM A(20)', '20 PRINT CHR$(6);:FOR I=0 TO 24:CURSOR 0,I:PRINT "R";I;:NEXT', '30 CONSOLE S5,20,R',
  '40 FOR I=5 TO 20:CURSOR 0,I:PRINT "S";I;:NEXT', '50 CURSOR 9,20:PRINT CHR$(1);:A(1)=CSRV', '60 CURSOR 39,22:PRINT "XY";:A(2)=CSRV:A(3)=CSRH',
  '70 CURSOR 9,21:PRINT CHR$(1);:A(4)=CSRV', '80 CURSOR 0,6:PRINT CHR$(4);:A(5)=CSRV:A(6)=CSRH', '90 CURSOR 39,23:PRINT CHR$(3);:A(7)=CSRV',
  '100 CURSOR 9,4:PRINT CHR$(2);:A(8)=CSRV', '110 PRINT CHR$(5);"H";CSRH;CSRV', '120 CURSOR 0,0:FOR I=1 TO 8:PRINT A(I);:NEXT',
  '130 CONSOLE C80,S0,24,N:PRINT STRING$("*",100):CURSOR 79,24:PRINT "Z";CSRH;CSRV']));
// the comma between GRAPH's items may be left out (programs have GRAPH CI1O1); a comma first or last is fine, two in a row Error 1
const gsame = (name, lines) => { const r = run(lines), e = x => (x.s.match(/\*Error \d+( in \d+)?/) || [''])[0];
  ok(name + ': G-RAM, F6h, F7h, error the same', r[0].g === r[1].g && r[0].f6 === r[1].f6 && r[0].f7 === r[1].f7 && e(r[0]) === e(r[1]),
    (r[0].g.match(/[1-9a-f]/g) || []).length + ' digits set, ' + [r[0].f6, r[0].f7] + ' ' + e(r[0]) + ' / ' + (r[1].g.match(/[1-9a-f]/g) || []).length + ', ' + [r[1].f6, r[1].f7] + ' ' + e(r[1])); };
for (const g of ['CI1O1', 'I1O2I2O1', 'I1 O1 C', 'CC', ',I1', 'I2,', 'FI1O12', 'I1O1:GRAPH O23I3', ',,I1', 'I1,,O1', 'I1O1X'])
  gsame('GRAPH ' + g, ['10 CONSOLE GN:GRAPH I1,O123,F:GRAPH ' + g + ':SET 5,5:LINE 0,0,100,50', '20 GRAPH I2:SET 9,9']);
gsame('GRAPH alone', ['10 GRAPH I1,O12:SET 3,3:GRAPH:SET 5,5']);
console.log(bad ? bad + ' FAILED' : 'BASIC2K GRAPH OK');
process.exit(bad ? 1 : 0);
