// basic2k_printer_test.js -- 2K BASIC's printer statements against MZ-1Z001 (rom/BASIC.mzt, not shipped): the same bytes
//   sent to the printer for PRINT/P, LIST/P, PAGE/P, COPY/P 1 / 0 / 9.  IMAGE/P and COPY/P 2-8 are left out of the 2K
//   BASICs (2026-12-02): Error 1 on all three
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
let bad = 0;
const L = ['PRINT/P "AB";1', 'PRINT/P 1,2', 'PRINT/P "X";', 'PRINT/P', 'PRINT/P TAB(5);"Y"', 'PRINT/P CHR$(5);CHR$(6);CHR$(16);CHR$(17);CHR$(18);CHR$(19);CHR$(20);CHR$(21);CHR$(1);CHR$(128)',
  '10 REM X', '20 PRINT 5', 'LIST/P', 'LIST/P 20', '30 PRINT "A";1:NEXT:IF A$="X" THEN GOSUB 9', 'LIST/P 30', 'PAGE/P 20', 'PAGE/P 0', 'PAGE/P 256', 'PRINT CHR$(6);"HI"', 'COPY/P 1', 'COPY/P 0',
  'COPY/P 9', 'COPY/P A', 'COPY/P', 'COPY/P (3)', 'CONSOLE C80:PRINT "WIDE"', 'COPY/P 1', 'REW', 'FAST'];
const res = [];
for (const f of ['h.js', 'h2k.js']) {
  const h = require(R + '/basic2k/probe/' + f).boot(); h.mz.printerOn = true; const out = []; h.mz.onprint = b => out.push(b);
  res.push(L.map(s => { out.length = 0; h.type(s + '\r'); h.sec(s.startsWith('COPY') ? 20 : /GRAPH|SET|LINE|CONSOLE/.test(s) ? 5 : 1.5); return Buffer.from(out).toString('hex') + ' F7 ' + h.mz.f7 + ' | ' + h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.').slice(-1)[0]; }));
}
L.forEach((s, i) => { const c = res[0][i] === res[1][i]; console.log((c ? 'OK   ' : 'FAIL ') + s + '  ' + res[0][i].slice(0, 80) + (c ? '' : ' / ' + res[1][i].slice(0, 80))); if (!c) bad++; });
// left out of the 2K BASICs: Error 1 (the printer gets nothing past COPY/P's ESC 3 ESC 4)
for (const [file, w] of [['h2k.js'], ['hc.js', 1]]) {
  const h = w ? require(R + '/basic2k/probe/hc.js').bootC('ours') : require(R + '/basic2k/probe/' + file).boot(); h.mz.printerOn = true; h.sec(2);
  for (const s of ['IMAGE/P "AB"', 'COPY/P 2', 'COPY/P 8', 'VERIFY', 'AUTO', 'KLIST', 'CHANGE']) {
    h.type(s + '\r'); h.sec(1); const t = h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.'); const c = t.slice(-2)[0] === '*Error 1';
    console.log((c ? 'OK   ' : 'FAIL ') + (w ? '2K COLOR BASIC: ' : '2K BASIC: ') + s + ': Error 1' + (c ? '' : '  ' + t.slice(-2).join(' | '))); if (!c) bad++;
  }
}
console.log(bad ? bad + ' FAILED' : 'BASIC2K PRINTER OK');
process.exit(bad ? 1 : 0);
