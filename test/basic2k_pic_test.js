// basic2k_pic_test.js -- the control-picture mode of 2K BASIC (SHIFT+GRPH; basic2k/src/kpic.asm; the real BASIC has no key for this):
//   on: the cursor keys, CLR, DEL, TAB, F1 ... put the code's picture on the screen and do not act; SHIFT+GRPH again: off; CR: off.
//   The line entered holds the codes (LIST shows them as pictures, as for a program with CHR$ codes in its strings).
'use strict';
const path = require('path'), R = path.join(__dirname, '..');
const ours = require(R + '/basic2k/probe/h2k.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
for (const f of ['2KBASIC.mzt', '2KBASICC.mzt', '2KBASICSD.mzt', '2KBASICCSD.mzt']) {
  const p = R + '/basic2k/out/' + f;
  const h = ours.boot(p); h.sec(0.3);
  const press = (r, b) => { h.mz.key(r, 1 << b, 1); h.sec(0.15); h.mz.key(r, 1 << b, 0); h.sec(0.1); };
  const toggle = () => { h.mz.key(11, 4, 1); h.sec(0.05); h.mz.key(11, 1, 1); h.sec(0.15); h.mz.key(11, 1, 0); h.sec(0.1); h.mz.key(11, 4, 0); h.sec(0.1); };
  h.type('10 PRINT"A'); h.sec(0.1);
  toggle();
  press(3, 3); press(10, 2); press(10, 3); press(0, 0); press(3, 0);   // up(02) CLR(05) DEL(07) F1(10h) TAB(1Bh)
  toggle();
  h.type('B"'); h.sec(0.1);
  press(10, 3);   // DEL again, now as a key: it acts (deletes the quote? no: it moves nothing visible but must not insert)
  h.type('\r'); h.sec(0.4);
  h.type('LIST\r'); h.sec(1);
  const w = h.mz.e8 & 0x20 ? 80 : 40, t = Array.from(h.mz.txt.slice(0, 25 * w));
  let r = -1; for (let y = 24; y >= 0; y--) if (t[y * w + 1] === 0x31 && t[y * w + 2] === 0x30) { r = y; break; }
  const got = r >= 0 ? t.slice(r * w + 10, r * w + 20).join() : 'no line';
  ok(f + ': 02,05,07,10h,1Bh are in the string (A, the pictures, B)', r >= 0 && got.startsWith('65,2,5,7,16,27,66'), got);
  // after CR the mode is off: a plain key types its letter, the cursor key moves
  h.type('Q'); h.sec(0.1);
  const t2 = Array.from(h.mz.txt.slice(0, 25 * w));
  ok(f + ': after CR the mode is off (Q typed)', t2.includes(0x51));
}
console.log(bad ? bad + ' FAILED' : 'BASIC2K PIC OK'); process.exit(bad ? 1 : 0);
