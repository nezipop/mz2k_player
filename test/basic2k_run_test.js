// basic2k_run_test.js -- 2K BASIC against MZ-1Z001 (rom/BASIC.mzt, the reference; not shipped): the same programs typed
//   in and RUN must print the same (control flow, FOR / NEXT, GOSUB, IF, ON, READ / DATA, errors with line numbers).
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js');
const PROGS = {
  'for next': ['10 FOR I=1 TO 3:PRINT I;:NEXT:PRINT I', '20 FOR K=1 TO 2:FOR L=1 TO 2:PRINT K*10+L;:NEXT L,K', '30 FOR M=1 TO 2 STEP .5:PRINT M;:NEXT:PRINT', '40 FOR J=3 TO 1:PRINT J:NEXT J:PRINT "J";J', '50 FOR N=5 TO 1 STEP -2:PRINT N;:NEXT:PRINT'],
  'gosub': ['10 GOSUB 100:PRINT "B";:GOSUB 100:PRINT', '20 END', '100 PRINT "A";:RETURN'],
  'if': ['10 IF 1 THEN PRINT "Y"', '20 IF 0 THEN PRINT "N":PRINT "N2"', '30 IF 1 THEN 50', '40 PRINT "X"', '50 IF 2>1 THEN PRINT "Z":PRINT "Z2"', '60 IF 1 GOTO 80', '70 PRINT "W"', '80 ON 2 GOTO 90,100', '90 PRINT 9', '100 PRINT 10', '110 ON 3 GOSUB 200,210,220:PRINT "R"', '120 A$="AB":IF A$="AB" THEN PRINT "S"', '130 END', '200 PRINT 200:RETURN', '210 PRINT 210:RETURN', '220 PRINT 220:RETURN'],
  'read data': ['10 READ A,B$,C:PRINT A;B$;C', '20 READ D$,E:PRINT D$;E', '30 RESTORE:READ F:PRINT F', '40 RESTORE 60:READ G:PRINT G', '50 DATA 1,HELLO,3', '60 DATA "X,Y",5:DATA 7', '70 READ H:PRINT H', '80 READ I'],
  'read data 2': ['10 READ A$:PRINT A$', '20 READ A$,B:PRINT A$;B', '30 READ A$,B:PRINT A$;B;"|"', '40 READ A:PRINT A', '50 READ A,B:PRINT A;B', '60 READ A:PRINT A', '100 DATA "AB"', '110 DATA "X,Y",5', '120 DATA X Y ,5', '130 DATA "5"', '140 DATA 1', '150 DATA 2', '160 DATA 1+1'],
  'arrays': ['10 DIM A(3),B$(2,2):A(3)=5:B$(2,1)="Z":PRINT A(3);A(0);B$(2,1)', '20 X=2.7:DIM C(5):C(X)=9:PRINT C(2);C(3)', '30 DIM D(2,3):FOR I=0 TO 2:FOR J=0 TO 3:D(I,J)=I*10+J:NEXT J,I:PRINT D(1,2);D(2,3)', '40 DIM A(2):PRINT "OK"', '50 E(1)=1'],
  'arrays 2': ['10 DIM A(3):PRINT A(4)'],
  'arrays 3': ['10 DIM A(3):A(-1)=1'],
  'strings': ['10 PRINT LEFT$("HELLO",2);RIGHT$("HELLO",2);MID$("HELLO",2,3)', '20 PRINT CHR$(65);ASC("A");VAL("12.5");STR$(12);LEN(STR$(-3))', '30 PRINT SPACE$(3);"|";STRING$("*",4)', '40 PRINT VAL("ABC");VAL(" 12 ");VAL("1E2")', '50 PRINT LEFT$("AB",5);RIGHT$("AB",0);"|";MID$("HELLO",4,9);"|";MID$("AB",3,1);"|"', '60 A$="":FOR I=1 TO 5:A$=A$+CHR$(64+I):NEXT:PRINT A$', '70 PRINT TAB(5);"X";TAB(2);"Y"', '80 PRINT CHR$($41);STR$(-1.5);STR$(1E10)'],
  'gc': ['10 FOR I=1 TO 600:A$=STRING$("X",100):B$=LEFT$(A$,50)+"Y":NEXT:PRINT LEN(B$);RIGHT$(B$,2)'],
  'poke peek': ['10 POKE 49152,65:PRINT PEEK(49152);PEEK($C000)', '20 POKE $C001,$42:PRINT PEEK(49153)'],
  'errors': ['10 PRINT 1', '20 GOTO 50'],
  'errors 2': ['10 RETURN'],
  'errors 3': ['10 NEXT'],
  'stop cont': ['10 PRINT 1:STOP:PRINT 2', '20 PRINT 3'],
  'loop sum': ['10 S=0:FOR I=1 TO 100:S=S+I:NEXT:PRINT S', '20 FOR I=1 TO 10:S=S*1.5:NEXT:PRINT S', '30 X=1:FOR I=1 TO 20:X=X/3:NEXT:PRINT X'],
};
let bad = 0;
const T = (h, s, w) => { h.type(s + '\r'); h.sec(w || 0.5); };
for (const name in PROGS) {
  const out = [];
  for (const h of [real.boot(), ours.boot()]) {
    for (const l of PROGS[name]) T(h, l);
    if (h === undefined) continue;
    T(h, 'RUN', name === 'gc' ? 40 : 4);
    if (name === 'stop cont') T(h, 'CONT', 2);
    const L = h.scr().split('\n').map(x => x.replace(/\.$/, '').trimEnd()); let i = -1; L.forEach((x, k) => { if (x === 'RUN') i = k; });
    out.push(L.slice(i + 1).filter(x => x.trim() && x !== '.').join(' | '));
  }
  if (out[0] !== out[1]) { bad++; console.log('DIFF ' + name + '\n  real ' + out[0] + '\n  2K   ' + out[1]); } else console.log('OK   ' + name + '  ' + out[0].slice(0, 70));
}
console.log(bad ? bad + ' DIFFERENT' : 'BASIC2K RUN OK');
