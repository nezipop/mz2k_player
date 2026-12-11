// basic2k_80b_test.js -- 2K BASIC 80B against SB-5520 (testsw/SB5520.mzt, not shipped), both on the player's MZ-80B:
//   the graphics statements (ports, errors, the G-RAM), PRINT's TAB, the printer (PRINT/P, COPY/P 1, PAGE/P), RALLYX (the same
//   screen and G-RAM), COPE! (its BASIC loads its code, LIMIT $635F; the game moves: a window it opens stays open)
//   node test/basic2k_80b_test.js
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const R = path.join(__dirname, '..'), T = R + '/testsw/';
const REAL = process.env.REAL || 'SB5520.mzt';   // REAL=SB5510.mzf node test/basic2k_80b_test.js: against the other one
if (!fs.existsSync(T + REAL)) { console.log('basic2k 80b: skipped (no testsw/' + REAL + ')'); process.exit(0); }
const h80 = require(R + '/basic2k/probe/h80.js'), OURS = R + '/basic2k/out/2KBASICB.mzt';
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'OK   ' : 'NG   ') + m); };
const md5 = a => crypto.createHash('md5').update(Buffer.from(a)).digest('hex').slice(0, 8);
const ready = h => { for (let i = 0; i < 120 && !/Ready\s*\.?$/.test(h.scr().trimEnd()); i++) h.sec(0.25); };
const tail = (h, n) => h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.').slice(-n).join(' | ');
const both = f => [REAL, OURS].map(b => f(h80.boot(b)));

// 1. statements: the ports, the dots on each page, the last lines on the screen
const L = ['GRAPH I1,C,O1', 'SET 10,10', 'PRINT POINT(10,10)', 'GRAPH I2', 'LINE 0,0,319,199', 'PRINT POINT(160,100)', 'GRAPH O12', 'GRAPH O',
  'GRAPH O3', 'GRAPH I0', 'GRAPH I3', 'GRAPH I1,F', 'PRINT POINT(5,5)', 'GRAPH C', 'POSITION 320,0', 'PRINT POINT(0,200)', 'CONSOLE GH',
  'GRAPH O12', 'CONSOLE C80', 'CONSOLE C40', 'CONSOLE R', 'CONSOLE N', 'PATTERN 3,"AB"', 'GRAPH I1,C,O12', 'LINE 3,7,300,150,17,190',
  'SET 319,199', 'PATTERN -5,"XYZ"', 'POSITION 310,100', 'PATTERN 4,"QQ"', 'GRAPH I2', 'BLINE 0,0,0,0', 'LINE 50,50,50,180', 'RESET 50,60'];
{
  const r = both(h => L.map(l => { h.type(l + '\r'); h.sec(0.4 + l.length / 40); ready(h);
    const m = h.mz, n = p => { let c = 0; for (const b of m.gram[p]) for (let v = b; v; v &= v - 1) c++; return c; };
    return [m.f4.toString(16), m.pa.toString(16), n(0), n(1), md5(m.gram[0]), md5(m.gram[1]), tail(h, 2)]; }));
  L.forEach((l, i) => ok(JSON.stringify(r[0][i]) === JSON.stringify(r[1][i]), l.padEnd(26) + ' F4 ' + r[1][i][0] + ' PA ' + r[1][i][1] + ' dots ' + r[1][i][2] + '/' + r[1][i][3] +
    (JSON.stringify(r[0][i]) === JSON.stringify(r[1][i]) ? '' : '  real ' + JSON.stringify(r[0][i]) + ' ours ' + JSON.stringify(r[1][i]))));
}
// 2. TAB moves the cursor without writing (past the row's end into the next row), a comma writes spaces
{
  const tests = ['5;TAB(8);"Q"', '"AB";TAB(10);"C"', '"ABCDEFGH";TAB(3);"C"', '"AB","E"', '"AB";TAB(45);"C"'];
  const r = both(h => { h.sec(1); return tests.map((t, i) => { const y = 3 + i * 3;
    h.type('PRINT CHR$(6);:CURSOR 0,' + y + ':PRINT STRING$("X",60):CURSOR 0,' + y + ':PRINT ' + t + ';\r'); h.sec(3);
    return Array.from(h.mz.txt.slice(y * 40, y * 40 + 80), c => String.fromCharCode(c || 95)).join(''); }); });
  tests.forEach((t, i) => ok(r[0][i] === r[1][i], 'PRINT ' + t.padEnd(22) + ' ' + JSON.stringify(r[1][i].slice(0, 46))));
}
// 3. the printer: the same bytes
{
  const P = ['PRINT/P "AB";5', 'GRAPH I1,O1:SET 0,0:SET 9,1:LINE 0,199,319,0', 'GRAPH I2:LINE 0,0,319,199:GRAPH I1', 'CONSOLE C40:PRINT "HELLO";5', 'COPY/P 1',
    'COPY/P 0', 'PAGE/P 3'];   // (COPY/P 2-4, IMAGE/P: left out of 2K BASIC 80B, 2026-12-02)
  const r = both(h => { h.mz.printerOn = true; const out = []; h.mz.onprint = b => out.push(b);
    return P.map(l => { out.length = 0; h.type(l + '\r'); h.sec(3 + l.length / 30); ready(h); return [out.length, md5(out), tail(h, 2)]; }); });
  P.forEach((l, i) => ok(JSON.stringify(r[0][i]) === JSON.stringify(r[1][i]), l.padEnd(26) + ' ' + r[1][i][0] + ' bytes ' + r[1][i][2] +
    (JSON.stringify(r[0][i]) === JSON.stringify(r[1][i]) ? '' : '  real ' + JSON.stringify(r[0][i]))));
}
// 4. games: LOAD, RUN, answer the loader's question
const game = (b, f, secs, at) => { const h = h80.boot(b), m = h.mz; m.tape.load(fs.readFileSync(T + f));
  h.type('LOAD\r'); for (let i = 0; i < 600 && !/Ready\s*\.?$/.test(h.scr().trimEnd()); i++) h.sec(0.5);
  h.type('RUN\r'); const shots = [];
  for (let t = 1; t <= secs; t++) { h.sec(1); if (/\(Y\/N\)/.test(h.scr())) h.type('Y\r');
    if (at[t]) at[t](h); if (t >= secs - 20 && t % 5 === 0) shots.push(md5(m.gram[0])); }
  return { txt: md5(h.scr().split('\n').filter(l => !/nezipop/.test(l)).join('\n')), g: md5(m.gram[0]), shots, scr: h.scr() }; };
if (fs.existsSync(T + 'RALLYX.mzt')) {
  const r = [REAL, OURS].map(b => game(b, 'RALLYX.mzt', 54, { 50: h => h.type(' ') }));
  ok(r[0].txt === r[1].txt && r[0].g === r[1].g, 'RALLYX: the same screen and G-RAM 54 s after RUN (later its random enemies move differently: the boot screen has one more line, so the random seed differs)');
}
if (fs.existsSync(T + 'COPE.mzt')) {   // ours: in 2K BASIC 80B the code is loaded about 10 s sooner (the real one: 110 s)
  const enter = h => { h.mz.key(3, 4, 1); h.sec(1); h.mz.key(3, 4, 0); };
  const r = game(OURS, 'COPE.mzt', 140, { 100: enter });
  const moving = new Set(r.shots).size;
  ok(!/Error/.test(r.scr) && moving >= 3, 'COPE!: no error, the game moves (' + moving + ' different screens of ' + r.shots.length + ')');
}
console.log(bad ? 'BASIC2K 80B: ' + bad + ' DIFFERENT' : 'BASIC2K 80B OK');
process.exit(bad ? 1 : 0);
