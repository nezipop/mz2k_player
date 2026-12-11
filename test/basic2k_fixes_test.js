// basic2k_fixes_test.js -- the differences BLACK ONION (MZ-1Z002) showed, 2K BASIC against MZ-1Z001 and 2K COLOR BASIC
//   against MZ-1Z002 (rom/, testsw/: not shipped): arrays of one name with 1 and 2 dimensions, what may follow a quoted DATA
//   item, statements typed directly (Error 19), A(I)=... whose right side makes a new variable, an array in an index,
//   math functions inside math functions, CIRCLE / BOX / PAINT with expressions (the value stack), DEF FN with BOX,
//   and BLACK ONION's first screen
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js'), hc = require(R + '/basic2k/probe/hc.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
const lines = h => h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.');
const cmp = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) === JSON.stringify(b) ? '' : JSON.stringify(a) + ' / ' + JSON.stringify(b));
const both = (name, f) => cmp(name, f(real.boot()), f(ours.boot()));
const bothC = (name, f) => { if (!fs.existsSync(R + '/rom/BASIC_1Z002.mzt')) return; cmp(name, f(hc.bootC('real')), f(hc.bootC('ours'))); };
const typed = ls => h => { const o = []; for (const l of ls) { h.type(l + '\r'); h.sec(0.5 + l.length / 40); o.push(lines(h).slice(-2).join(' | ')); } return o; };
const prog = ps => h => ps.map(p => { h.type('NEW\r'); h.sec(0.3); for (const l of p) { h.type(l + '\r'); h.sec(0.3 + l.length / 40); } h.type('RUN\r'); h.sec(2); return lines(h).slice(-2).join(' | '); });

both('arrays: 1 and 2 dimensions are two arrays, 3 is Error 1', typed(['DIM M(1),M(3,3):M(1)=5:M(2,2)=7:PRINT M(1);M(2,2);M(0)', 'DIM M$(2),M$(3,3):M$(1)="A":M$(2,2)="B":PRINT M$(1);M$(2,2)',
  'CLR:DIM Q(2,2,2)', 'Q(1,1,1)=1', 'CLR:DIM M(3,3):M(1)=1', 'CLR:DIM M(2,3):DIM M(3,2)', 'CLR:DIM M(1):DIM M(2)', 'CLR:DIM M(3):DIM M(2):PRINT "OK"', 'CLR:M(5)=1']));
both('DATA: after a quoted item', prog([['10 DATA "AB":PRINT "X"', '20 READ A$:PRINT A$'], ['10 DATA "AB" :PRINT "X"', '20 READ A$:PRINT A$'],
  ['10 DATA "AB","CD":PRINT "X"', '20 READ A$,B$,C$:PRINT A$;B$;C$'], ['10 DATA "AB"X,"CD"', '20 READ A$,B$:PRINT A$;B$'], ['10 DATA "AB"X:PRINT "Y"', '20 READ A$,B$:PRINT A$;B$'],
  ['10 DATA "AB":PRINT "Y"', '20 DATA "CD"', '30 READ A$,B$:PRINT A$;B$'], ['10 DATA "AB","5":PRINT "Y"', '20 READ A$,B:PRINT A$;B'], ['10 DATA 5:PRINT "X"', '20 READ A:PRINT A'],
  ['10 DATA AB:PRINT "X"', '20 READ A$:PRINT A$'], ['10 DATA 1+2+3,3+-1,--5,1 2,1.5E1+1', '20 READ A,B,C,D,E:PRINT A;B;C;D;E']]));
both('typed statements: Error 19', typed(['READ A', 'GOSUB 10', 'RETURN', 'IF 1 THEN PRINT 5', 'INPUT A', 'ON 1 GOTO 10', 'STOP', 'END', 'PRINT 1:STOP', 'RESTORE', 'GOTO 10', 'NEXT', 'CONT']));
both('A(I)=... making a new variable on the right', prog([['10 DIM M(3):M(1)=Q+1:PRINT M(1)'], ['10 DIM M(3):M(1)=5:M(2)=Q+M(1):M(3)=7:PRINT M(1);M(2);M(3)'], ['10 DIM M$(3):M$(1)="A"+STR$(Q):PRINT M$(1)'],
  ['10 DIM M(1),M(10,10),M$(10,4):FOR B=0 TO 10:M$(B,0)="11111111111":NEXT', '20 FORB=0TO10:FORA=1TO11:M(A-1,B)=VAL(MID$(M$(B,F),A,1)):NEXTA,B:PRINT M(10,10);A;B']]));
both('an array in an index', prog([['10 DIM K(3),M(5,5):K(1)=2:M(K(1),3)=7:PRINT M(2,3);M(K(1),K(1)+1)'], ['10 DIM K(3),M(5,5):K(2)=3:M(1,K(2))=4:PRINT M(1,3);M(K(1)+1,K(K(2)-1))']]));
both('SIZE: strings dropped at once (a string put again, a half-done expression after an error)', typed([
  'CLR:A$="":I=0:S=0:T=0:S=SIZE:FOR I=1 TO 300:A$=STR$(I)+"ABCDEFGH":NEXT:A$="":T=SIZE:PRINT S-T',
  'CLR:B$="X":S=0:T=0:S=SIZE:B$=STRING$("Q",200):B$="Y":T=SIZE:PRINT S-T', 'CLR:S=0:T=0:B$=STRING$("Q",200):S=SIZE', 'B$=B$+B$', 'T=SIZE:PRINT S-T']));
both('math functions inside math functions', typed(['PRINT SQR(EXP(2));SIN(COS(1))', 'PRINT LN(SQR(9));ATN(TAN(0.5));EXP(LOG(100))', 'PRINT INT(SQR(4+RND(-1))*100)', 'PRINT INT(SQR(RND(-1)*15)*100)']));
const dots = (h, l) => { hc.run(h, ['GRAPH I1,O1,C:' + l]); let s = 0, n = 0; for (let y = 0; y < 200; y++) for (let x = 0; x < 320; x++) { const c = hc.col(h, x, y); if (c) { n++; s = (s * 31 + x * 1000 + y + c) % 1000000007; } } return n + ':' + s; };
bothC('CIRCLE / BOX / PAINT with expressions', h => ['CIRCLE 36,7,18-0*3,.15', 'C=0:CIRCLE36,(14+0)/2+(57-0)*(3-3),18-C^2*3,.15', 'BOX 10*2,10*2,50*2,40*2,F2*1',
  'BOX 10,10,100,80:PAINT 50*1,40*1,7-2+2', 'CIRCLE 100,100,20*2,0.5*1,0.9*1,2*2,O'].map(l => dots(h, l)));
bothC('DEF FN I-S kept across BOX / PAINT', typed(['DEF FNK(X)=X*3:DEF FNP(X)=X+100:DEF FNS(X)=X-1', 'BOX 1,1,90,90,F3:PAINT 150,150,1', 'PRINT FNK(2);FNP(1);FNS(9)']));
// the cursor while a key is awaited: 1Fh (93h with GRPH / SFT LOCK / kana) and the character under it in turn, 0.33 s each;
//   SFT LOCK types small letters (2026-12-02)
{ require(R + '/web/js/keymap.js'); const KN = globalThis.MZKEYS.NAMES, rb = {}; KN.forEach((r, row) => r.forEach((n, b) => { if (n && !(n in rb)) rb[n] = [row, b]; }));
  both('the cursor: its blink and characters', h => { h.sec(1); const m = h.mz, o = [];
    const tap = n => { const [r, b] = rb[n]; m.key(r, 1 << b, 1); h.sec(0.1); m.key(r, 1 << b, 0); h.sec(0.3); };
    const watch = () => { const at = m.ram[0x11D2] * 40 + m.ram[0x11D1], t = [], cs = new Set(); let prev = null, t0 = m.cpu.t;
      for (let i = 0; i < 300; i++) { h.sec(0.005); const c = at < 0 ? -1 : m.txt[at]; cs.add(c); if (prev !== null && c !== prev) t.push((m.cpu.t - t0) / 4e6); prev = c; }
      return [...cs].sort().join('/') + ' every ' + ((t[t.length - 1] - t[0]) / (t.length - 1)).toFixed(2) + ' s'; };   // (the mean, to 0.01 s)
    o.push(watch()); for (const k of ['GRPH', 'SFT LOCK', 'カナ']) { tap(k); o.push(k + ' ' + watch()); tap(k); }
    tap('SFT LOCK'); tap('A'); tap('B'); tap('SFT LOCK'); h.type('\r'); h.sec(0.5); o.push(lines(h).slice(-3).join(' | ')); return o; }); }
if (fs.existsSync(R + '/rom/BASIC_1Z002.mzt') && fs.existsSync(R + '/testsw/BlackOnion.cas')) {
  require(R + '/web/js/tape.js'); const T = globalThis.Tape;
  const mzt = Buffer.from(T.parseWAV(T.casToWAV(fs.readFileSync(R + '/testsw/BlackOnion.cas'))));
  bothC('BLACK ONION: the first screen (15 s after RUN)', h => { h.mz.tape.load(mzt); h.type('LOAD\r'); for (let i = 0; i < 60 && !/BLACK[\s\S]*Ready\s*\.?\s*$/.test(h.scr()); i++) h.sec(1);
    h.type('RUN\r'); h.sec(15); let s = 0; for (let p = 0; p < 3; p++) for (let i = 0; i < 16384; i++) s = (s * 31 + h.mz.gram[p][i]) % 1000000007; return [lines(h).slice(-5), s]; });
}
console.log(bad ? bad + ' FAILED' : 'BASIC2K FIXES OK');
process.exit(bad ? 1 : 0);
