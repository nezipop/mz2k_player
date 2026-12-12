// guess_model_test.js -- Tape.guessModel (web/js/tape.js): which machine a machine-code tape seems to be for.
//   2026-12-12: MZ-80K games (UCHOTOS, SHOOTER 80K) were called MZ-700 ones, because the bytes of other instructions
//   looked like "LD BC / HL,Dxxxh" (colour V-RAM): DD 36 [01 E0 DD], C6 [21 32 DC], 3E [01 CD DA].  Now only the code
//   reached from the start address is looked at (Tape.codeFrom).
//   Small bodies of the test's own (no received software).
//   node test/guess_model_test.js
'use strict';
const { Tape } = require('../web/js/tape.js');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info !== undefined ? '  ' + info : '')); if (!c) bad++; };
// read to 1200h and started there, as the 80K / 700 programs (CALL 0012h is the monitor's, outside the body)
const g = (bytes, load = 0x1200, exec = load) => Tape.guessModel(Uint8Array.from(bytes), load, exec);

// 80K code: monitor calls (CALL 0012h, CALL 0006h), the 8255 (LD (E002h),A)
const k80 = [0xCD, 0x12, 0x00, 0xCD, 0x06, 0x00, 0x32, 0x02, 0xE0];
const RET = [0xC9];
ok('plain 80K code -> mz80k', g(k80.concat(RET)) === 'mz80k', g(k80.concat(RET)));
// IX / IY code like UCHOTOS's, and operands like SHOOTER 80K's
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
  0xC6, 0x21, 0x32, 0xDC, 0x43, // ADD A,21h / LD (43DCh),A
  0x3E, 0x01, 0xCD, 0xDA, 0x2E, // LD A,1 / CALL 2EDAh
];
ok('80K code with IX / IY instructions and such operands -> mz80k (not mz700)', g(k80.concat(ix, RET)) === 'mz80k', g(k80.concat(ix, RET)));
// real colour V-RAM writes still make it a 700 program
const col = [0x21, 0x00, 0xD8, 0x11, 0x01, 0xD8];   // LD HL,D800h / LD DE,D801h
ok('80K code + LD HL,D800h -> mz700', g(k80.concat(ix, col, RET)) === 'mz700', g(k80.concat(ix, col, RET)));
ok('LD (D9F0h),A -> mz700', g(k80.concat([0x32, 0xF0, 0xD9], RET)) === 'mz700');
ok('LD HL,DD00h -> mz700', g(k80.concat([0x21, 0x00, 0xDD], RET)) === 'mz700');
ok('POP IX then LD HL,D800h -> mz700', g(k80.concat([0xDD, 0xE1, 0x21, 0x00, 0xD8], RET)) === 'mz700');
ok('bank switch OUT (E0h),A -> mz700', g(k80.concat([0xD3, 0xE0], RET)) === 'mz700');
// only the code reached from the start counts: after RET (data), or reached by JP / CALL / JR / DJNZ
ok('LD HL,D800h-like bytes after RET (data) -> mz80k', g(k80.concat(RET, col)) === 'mz80k');
//   at 1200h: JP 1208h / data / LD HL,D800h / RET
const jp = [0xC3, 0x08, 0x12, 0x21, 0x00, 0xD8, 0x00, 0x00].concat(k80, RET);
ok('jumped over by JP -> mz80k', g(jp, 0x1200, 0x1200) === 'mz80k', g(jp, 0x1200, 0x1200));
const call = k80.concat([0xCD, 0x0D, 0x12, 0xC9, 0x21, 0x00, 0xD8, 0xC9]);   // CALL 120Dh / RET / LD HL,D800h / RET
ok('reached by CALL -> mz700', g(call, 0x1200, 0x1200) === 'mz700', g(call, 0x1200, 0x1200));
const jr = k80.concat([0x18, 0x01, 0xC9, 0x21, 0x00, 0xD8, 0xC9]);           // JR +1 / RET / LD HL,D800h / RET
ok('reached by JR -> mz700', g(jr, 0x1200, 0x1200) === 'mz700', g(jr, 0x1200, 0x1200));
const ixlen = k80.concat([0xDD, 0x36, 0x01, 0x21, 0x21, 0x00, 0xD8, 0xC9]);  // LD (IX+1),21h / LD HL,D800h: lengths right
ok('after an IX instruction -> mz700', g(ixlen) === 'mz700', g(ixlen));
const ed = k80.concat([0xED, 0x53, 0x00, 0x30, 0x21, 0x00, 0xD8, 0xC9]);     // LD (3000h),DE / LD HL,D800h
ok('after LD (nn),DE -> mz700', g(ed) === 'mz700', g(ed));
// the MZ-2000 / 80B rules are unchanged
ok('OUT (F7h),A -> mz2000', g([0xD3, 0xF7]) === 'mz2000');
ok('OUT (F4h),A -> mz80b', g([0xD3, 0xF4]) === 'mz80b');
ok('nothing known -> null', g([0x00, 0x00, 0xC9]) === null);
// the bundled demos
const fs = require('fs'), path = require('path');
for (const [f, want] of [['STARFORT.mzt', 'mz700'], ['HAKOYA.mzt', 'mz80k'], ['STARFORT80K.mzt', 'mz80k'], ['ZEROLINE.mzt', 'mz2000']]) {
  const d = fs.readFileSync(path.join(__dirname, '../web/demo', f)), size = d[0x12] | d[0x13] << 8;
  const r = Tape.guessModel(d.subarray(128, 128 + size), d[0x14] | d[0x15] << 8, d[0x16] | d[0x17] << 8); ok('demo ' + f + ' -> ' + want, r === want, r);
}
console.log(bad ? 'FAILED: ' + bad : 'all OK'); process.exit(bad ? 1 : 0);
