// basic2k_nodata_test.js -- 2K BASIC has no data files (taken out on 2026-12-02 for MON's room; basic2k/NOTES.md):
//   WOPEN, ROPEN, INPUT/T: typed Error 19, in a program Error 63; PRINT/T Error 63; CLOSE [/T] does nothing.  All three builds
//   node test/basic2k_nodata_test.js
'use strict';
const path = require('path'), R = path.join(__dirname, '..');
const h2k = require(R + '/basic2k/probe/h2k.js'), h80 = require(R + '/basic2k/probe/h80.js');
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const ready = h => { for (let i = 0; i < 80 && !/Ready\s*\.?$/.test(h.scr().trimEnd()); i++) h.sec(0.25); };
const last = h => h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.' && !/^Ready/.test(x.trim())).slice(-1)[0].trim();
const cases = [['WOPEN "A"', '*Error 19'], ['ROPEN "A"', '*Error 19'], ['INPUT/T A', '*Error 19'], ['PRINT/T 1', '*Error 63'], ['CLOSE:PRINT "OK"', 'OK'],
  ['CLOSE/T:PRINT "OK"', 'OK'], ['NEW', ''], ['10 WOPEN "A"', ''], ['RUN', '*Error 63 in 10'], ['10 ROPEN "A"', ''], ['RUN', '*Error 63 in 10'],
  ['10 INPUT/T A', ''], ['RUN', '*Error 63 in 10'], ['10 PRINT/T 1', ''], ['RUN', '*Error 63 in 10'], ['10 CLOSE/T:PRINT "OK"', ''], ['RUN', 'OK']];
for (const [name, h] of [['2K BASIC', h2k.boot()], ['2K COLOR BASIC', h2k.boot(R + '/basic2k/out/2KBASICC.mzt')], ['2K BASIC 80B', h80.boot(R + '/basic2k/out/2KBASICB.mzt')]]) {
  for (let i = 0; i < 40 && !/Ready/.test(h.scr()); i++) h.sec(0.25);
  for (const [l, want] of cases) { h.type(l + '\r'); h.sec(0.5); ready(h); if (want) { const got = last(h); ok(got === want, name + ': ' + l.padEnd(22) + ' ' + got); } }
}
console.log(bad ? 'BASIC2K NODATA: ' + bad + ' FAILED' : 'BASIC2K NODATA OK');
process.exit(bad ? 1 : 0);
