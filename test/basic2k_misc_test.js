// basic2k_misc_test.js -- 2K BASIC against MZ-1Z001 (rom/BASIC.mzt, not shipped): TI$, the beeps (errors, BREAK, RUN with
//   no program), DEF FN, DEF KEY / the function keys, IF ... GOSUB, CHR$ / STRING$, LIMIT and SIZE, GET's key codes
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
const lines = h => h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.');
const both = (name, f) => { const a = f(real.boot()), b = f(ours.boot()); ok(name, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? '' : JSON.stringify(a) + ' / ' + JSON.stringify(b)); };
both('TI$', h => { const o = []; const T = (s, w) => { h.type(s + '\r'); h.sec(w || 0.5); o.push(lines(h).slice(-2).join(' | ')); };
  T('TI$="123456":PRINT TI$'); h.sec(3); T('PRINT TI$'); T('TI$="235958":FOR I=1 TO 300:NEXT:PRINT TI$', 3); T('TI$="115959"', 1.5); T('PRINT TI$');
  for (const s of ['12345', '246000', 'AB0000', '006000', '000060']) T('TI$="' + s + '"'); T('TIME$="010203":PRINT TI$;LEN(TI$)'); return o; });
both('beeps', h => { const o = []; const T = (s, w) => { let n = 0; const p = h.mz.outp.bind(h.mz); h.mz.outp = (q, v) => { if (q === 0xE3 && (v === 4 || v === 5)) n++; p(q, v); }; h.type(s + '\r'); h.sec(w || 0.8); h.mz.outp = p; o.push(s + '=' + n); };
  T('NEW'); T('RUN'); T('PRINT 1'); T('X'); T('10 STOP'); T('RUN'); T('CONT'); return o; });
both('DEF FN', h => { h.type('NEW\r'); h.sec(0.3); for (const l of ['10 X=5:DEF FNA(X)=X*2:PRINT FNA(3);X', '20 DEF FNB(Y)=FNA(Y)+Y:PRINT FNB(4)', '25 DEF FNR(X)=INT(5.5*X):PRINT FNR(3);FN R(1)+1',
  '30 DEF FNC(Q)=FNB(Q)+1:DEF FND(Q)=FNC(Q)+1:DEF FNE(Q)=FND(Q)+1:PRINT FNE(1)', '40 DEF FNF(Q)=FNE(Q)+1:PRINT FNF(1)']) { h.type(l + '\r'); h.sec(0.5); }
  h.type('RUN\r'); h.sec(3); const o = lines(h).slice(-6); h.type('PRINT FNZ(1)\r'); h.sec(0.5); h.type('DEF FNAB(X)=1\r'); h.sec(0.5); h.type('CLR:PRINT FNA(1)\r'); h.sec(0.5); return o.concat(lines(h).slice(-6)); });
both('DEF KEY and the function keys', h => { const T = (s, w) => { h.type(s + '\r'); h.sec(w || 0.5); };
  const F = n => { const r = n <= 8 ? 0 : 1, b = (n - 1) & 7; h.mz.key(r, 1 << b, 1); h.sec(0.1); h.mz.key(r, 1 << b, 0); h.sec(0.6); };
  T('NEW'); T('PRINT CHR$(6);'); T('10 PRINT "PROG"'); F(1); F(2); T('DEF KEY(3)=PRINT 99'); F(3); T(''); T('DEF KEY(11)=Q'); T('DEF KEY(4)=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123'); F(4); T(''); return lines(h); });
both('IF ... GOSUB', h => { h.type('NEW\r'); h.sec(0.3); for (const l of ['10 IF 1 GOSUB 100:PRINT "A"', '20 IF 0 GOSUB 100:PRINT "B"', '30 IF 1 PRINT "C"', '100 PRINT "SUB":RETURN']) { h.type(l + '\r'); h.sec(0.4); } h.type('RUN\r'); h.sec(2); return lines(h).slice(-5); });
both('CHR$, STRING$', h => { for (const l of ['PRINT ASC(CHR$(296));ASC(CHR$(511))', 'PRINT CHR$(-1)', 'PRINT STRING$(2,300)', 'PRINT STRING$("AB",3);STRING$(CHR$(66),2)']) { h.type(l + '\r'); h.sec(0.5); } return lines(h).slice(-8); });
both('LIMIT and SIZE', h => { for (const l of ['PRINT SIZE', 'LIMIT $8FFF:PRINT SIZE', 'LIMIT MAX:PRINT SIZE', 'LIMIT $FFFF', 'LIMIT $FE00:PRINT SIZE']) { h.type(l + '\r'); h.sec(0.5); } return lines(h).slice(-10); });
// (AUTO, KLIST, CHANGE, REW, FAST: left out of the 2K BASICs, 2026-12-02; Error 1 in basic2k_printer_test)
both('typed lines keep the variables', h => { for (const l of ['A=5:DIM B(3):B(2)=7:C$="XY"', '10 PRINT 1', '20 REM ABCDEFGHIJKLMNOP', 'PRINT A;B(2);C$', '10', 'PRINT A;B(2);C$', '15 X=1', 'D=9:PRINT A;B(2);C$;D']) { h.type(l + '\r'); h.sec(0.6); } return lines(h).slice(-8); });
both('CONSOLE: the commas may be left out', h => { const o = []; let w = 0, pa = 0; const p = h.mz.outp.bind(h.mz);
  h.mz.outp = (q, v) => { q &= 0xff; if (q === 0xE8) w = v & 0x20; else if (q === 0xE0) pa = v; p(q, v); };
  for (const l of ['CONSOLE', 'CONSOLE:PRINT 6', 'CONSOLEGHC40S0,24', 'CONSOLE R N', 'CONSOLE ,C80', 'CONSOLE S 0 , 24 C 40 R', 'CONSOLE GNN',
    'CONSOLE C40,', 'CONSOLE C40,,R', 'CONSOLE R,,N', 'CONSOLE ,', 'CONSOLE RX']) { h.type(l + '\r'); h.sec(1); o.push(l + ' => ' + lines(h).slice(-2).join(' | ') + ' w' + w + ' a' + (pa & 0x10)); }
  h.mz.outp = p; return o; });
both('LIST starts on a new line', h => { for (const l of ['10 REM X', 'PRINT "A";:LIST', 'PRINT "B";:LIST 10:PRINT "C";:LIST 10']) { h.type(l + '\r'); h.sec(1); } return lines(h).slice(-7); });
// SPACE held stops LIST (from where it is: the speeds differ, so only that it stops and goes on), SHIFT + a cursor key repeats fast
{ const run = h => { for (let i = 1; i <= 30; i++) { h.type(i * 10 + ' REM ' + i + '\r'); h.sec(0.3); } h.type('LIST\r'); h.sec(0.1);
    h.mz.key(3, 2, 1); h.sec(0.5); const a = h.scr(); h.sec(1); const b = h.scr(); h.mz.key(3, 2, 0); h.sec(3); return [a === b, /300 REM 30/.test(h.scr())]; };
  const a = run(real.boot()), b = run(ours.boot()); ok('SPACE stops LIST, then it goes on', JSON.stringify(a) === '[true,true]' && JSON.stringify(b) === '[true,true]', JSON.stringify(a) + ' / ' + JSON.stringify(b)); }
{ const run = (h, sh, hold) => { h.sec(1); const pr = (r, bt, s, t) => { if (s) { h.mz.key(11, 4, 1); h.sec(0.05); } h.mz.key(r, 1 << bt, 1); h.sec(t); h.mz.key(r, 1 << bt, 0); h.sec(0.05); if (s) { h.mz.key(11, 4, 0); h.sec(0.05); } };
    pr(10, 2, false, 0.05); pr(3, 6, sh, hold); h.type('X'); let p = -1; h.scr().split('\n').forEach((l, i) => { const c = l.search(/X/); if (c >= 0 && p < 0) p = i * 40 + c; }); return p; };
  const o = []; for (const [sh, hold] of [[false, 2], [true, 1], [true, 2]]) o.push([run(real.boot(), sh, hold), run(ours.boot(), sh, hold)]);
  ok('SHIFT + cursor repeats fast (as many cells, within 3)', o.every(([a, b]) => Math.abs(a - b) <= 3) && o[0][0] === 1 && o[2][0] > 30, JSON.stringify(o)); }
console.log(bad ? bad + ' FAILED' : 'BASIC2K MISC OK');
process.exit(bad ? 1 : 0);
