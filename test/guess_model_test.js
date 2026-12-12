// guess_model_test.js -- Tape.guessModel (web/js/tape.js): which machine a machine-code tape seems to be for.
//   2026-12-12: an MZ-80K game (UCHOTOS) was called an MZ-700 one, because its IX code held the byte patterns of
//   "LD BC / HL,Dxxxh" (colour V-RAM): LD (IX+1),E0h + DD.. = DD 36 [01 E0 DD], LD A,(3021h) + DD.. = [3A 21 30] DD.
//   Small bodies of the test's own (no received software).
//   node test/guess_model_test.js
'use strict';
const { Tape } = require('../web/js/tape.js');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info !== undefined ? '  ' + info : '')); if (!c) bad++; };
const g = bytes => Tape.guessModel(Uint8Array.from(bytes));

// 80K code: monitor calls (CALL 0012h, CALL 0006h), the 8255 (LD (E002h),A)
const k80 = [0xCD, 0x12, 0x00, 0xCD, 0x06, 0x00, 0x32, 0x02, 0xE0, 0xC9];
ok('plain 80K code -> mz80k', g(k80) === 'mz80k', g(k80));
// + IX code like UCHOTOS's
const ix = [
  0xDD, 0x36, 0x01, 0xE0,       // LD (IX+1),E0h
  0xDD, 0x72, 0x02,             // LD (IX+2),D
  0xFD, 0x7E, 0x01,             // LD A,(IY+1)
  0x3C,                         // INC A
  0xDD, 0xBE, 0x01,             // CP (IX+1)
  0x3A, 0x21, 0x30,             // LD A,(3021h)
  0xDD, 0x77, 0x04,             // LD (IX+4),A
  0x32, 0x21, 0x30,             // LD (3021h),A
  0xDD, 0x21, 0x1E, 0x30,       // LD IX,301Eh
  0xDD, 0x36, 0x01, 0xF0, 0xDD, 0xE1,   // LD (IX+1),F0h / POP IX
  0xDD, 0x77, 0x01, 0xAF, 0xDD, 0x77, 0x04,   // LD (IX+1),A / XOR A / LD (IX+4),A
];
ok('80K code with IX / IY instructions -> mz80k (not mz700)', g(k80.concat(ix)) === 'mz80k', g(k80.concat(ix)));
// real colour V-RAM writes still make it a 700 program
const col = [0x21, 0x00, 0xD8, 0x11, 0x01, 0xD8];   // LD HL,D800h / LD DE,D801h
ok('80K code + LD HL,D800h -> mz700', g(k80.concat(ix, col)) === 'mz700', g(k80.concat(ix, col)));
ok('LD (D9F0h),A -> mz700', g(k80.concat([0x32, 0xF0, 0xD9])) === 'mz700');
ok('POP IX then LD HL,D800h -> mz700', g(k80.concat([0xDD, 0xE1, 0x21, 0x00, 0xD8])) === 'mz700');
ok('bank switch OUT (E0h),A -> mz700', g(k80.concat([0xD3, 0xE0])) === 'mz700');
// the MZ-2000 / 80B rules are unchanged
ok('OUT (F7h),A -> mz2000', g([0xD3, 0xF7]) === 'mz2000');
ok('OUT (F4h),A -> mz80b', g([0xD3, 0xF4]) === 'mz80b');
ok('nothing known -> null', g([0x00, 0x00, 0xC9]) === null);
// the bundled demos
const fs = require('fs'), path = require('path');
for (const [f, want] of [['STARFORT.mzt', 'mz700'], ['HAKOYA.mzt', 'mz80k'], ['ZEROLINE.mzt', 'mz2000']]) {
  const d = fs.readFileSync(path.join(__dirname, '../web/demo', f)), size = d[0x12] | d[0x13] << 8;
  const r = Tape.guessModel(d.subarray(128, 128 + size)); ok('demo ' + f + ' -> ' + want, r === want, r);
}
console.log(bad ? 'FAILED: ' + bad : 'all OK'); process.exit(bad ? 1 : 0);
