// basic2k_tape_test.js -- 2K BASIC's tape against MZ-1Z001 (rom/BASIC.mzt, the reference; not shipped):
//   1. LOAD the test programs (testsw/basic/*.mzt, not shipped): the program bytes in memory the same as MZ-1Z001's
//   2. a program SAVEd by 2K BASIC is the same MZT as MZ-1Z001's SAVE of the same program, and each LOADs the other's
//   3. LOAD "name" skips other files (FOUND ...), messages the same (VERIFY: left out of the 2K BASICs)
//   5. a copy gone wrong: the second one read (header / body), both wrong: CHECK SUM ERROR
//   6. 028Eh (the next header to 1140h): the flags, HL, BC, 1140h, the screen; a copy wrong, both wrong, BREAK
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
const T = (h, s, w) => { h.type(s + '\r'); h.sec(w || 0.5); };
const waitReady = (h, max) => { for (let i = 0; i < max * 4; i++) { h.sec(0.25); const L = h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.'); if (/^Ready/.test(L[L.length - 1] || '')) return true; } return false; };
const prog = m => { let p = 0x545c, o = []; for (let k = 0; k < 5000 && (m[p] | m[p + 1] << 8); k++) { const n = m[p] | m[p + 1] << 8; o.push(Array.from(m.slice(p, n), x => x.toString(16).padStart(2, '0')).join('')); p = n; } return o.join('|'); };
const tail = (h, n) => h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.').map(x => x.replace(/\.$/, '').trimEnd()).slice(-n).join(' | ');
// 1
for (const f of ['ETEN_BASIC.mzt', 'PITMAN2000_BAS.mzt', 'GALACTICA_WARSB.mzt']) {
  const p = R + '/testsw/basic/' + f; if (!fs.existsSync(p)) continue;
  const res = [];
  for (const h of [real.boot(), ours.boot()]) { h.mz.tape.load(fs.readFileSync(p)); T(h, 'LOAD'); waitReady(h, 200); res.push([prog(h.mz.ram), tail(h, 3)]); }
  ok('LOAD ' + f + ': the program the same', res[0][0] === res[1][0] && res[0][0].length > 100, res[0][0].length + ' / ' + res[1][0].length + ' chars');
  ok('LOAD ' + f + ': the messages the same', res[0][1] === res[1][1], res[0][1] === res[1][1] ? res[0][1] : 'real ' + res[0][1] + ' / 2K ' + res[1][1]);
}
// 2
const P = ['10 PRINT "HI";A$', '20 FOR I=1 TO 3:NEXT', '30 REM SAVE TEST'];
const saved = [];
for (const h of [real.boot(), ours.boot()]) {
  for (const l of P) T(h, l);
  h.mz.tape.blank(); const s = []; h.mz.tape.onsave = m => s.push(m);
  T(h, 'SAVE "ABC"'); waitReady(h, 120); saved.push([s[0], tail(h, 2)]);
}
ok('SAVE: both wrote a file', saved[0][0] && saved[1][0]);
if (saved[0][0] && saved[1][0]) ok('SAVE: the same MZT (header and body)', Buffer.from(saved[0][0]).equals(Buffer.from(saved[1][0])), Buffer.from(saved[1][0].slice(0, 24)).toString('hex'));
ok('SAVE: the messages the same', saved[0][1] === saved[1][1], saved[0][1] + ' / ' + saved[1][1]);
if (saved[0][0] && saved[1][0]) {
  const a = real.boot(), b = ours.boot();
  a.mz.tape.load(Buffer.from(saved[1][0])); T(a, 'LOAD'); waitReady(a, 60);
  b.mz.tape.load(Buffer.from(saved[0][0])); T(b, 'LOAD'); waitReady(b, 60);
  ok('2K BASIC\'s tape LOADs in MZ-1Z001 and the other way', prog(a.mz.ram) === prog(b.mz.ram) && prog(a.mz.ram).length > 20);
}
// 3
{
  // two files on one tape, the second one asked for: testsw/basic/ if there, else ABC from 2. and a copy named ABD
  const tb = R + '/testsw/basic/', have = fs.existsSync(tb + 'ETEN_BASIC.mzt') && fs.existsSync(tb + 'PITMAN2000_BAS.mzt');
  let two = null, name = 'PITMAN2000_BAS';
  if (have) two = Buffer.concat([fs.readFileSync(tb + 'ETEN_BASIC.mzt'), fs.readFileSync(tb + 'PITMAN2000_BAS.mzt')]);
  else if (saved[0][0]) { const b2 = Buffer.from(saved[0][0]); b2[3] = 'D'.charCodeAt(0); two = Buffer.concat([Buffer.from(saved[0][0]), b2]); name = 'ABD'; }
  const res = [];
  if (two) for (const h of [real.boot(), ours.boot()]) { h.mz.tape.load(two); T(h, 'LOAD "' + name + '"'); waitReady(h, 300); res.push([prog(h.mz.ram).length, tail(h, 4)]); }
  if (two) ok('LOAD "name" skips the other file', res[0][0] === res[1][0] && res[0][1] === res[1][1], 'real ' + res[0][1] + ' / 2K ' + res[1][1]);
}
// 4. a machine-code file to its own address
{
  const f = R + '/testsw/basic/ETEN_ML.mzt';
  if (fs.existsSync(f)) {
    const res = [];
    for (const h of [real.boot(), ours.boot()]) { h.mz.tape.load(fs.readFileSync(f)); T(h, 'LIMIT $8FFF'); T(h, 'LOAD'); waitReady(h, 200); res.push([Buffer.from(h.mz.ram.slice(0x9000, 0xB000)).toString('hex'), tail(h, 3)]); }
    const want = fs.readFileSync(f).slice(128, 128 + 0x2000).toString('hex');
    ok('LOAD a machine-code file: to 9000h, the same bytes', res[1][0] === want && res[0][0] === want);
    ok('LOAD a machine-code file: the messages the same', res[0][1] === res[1][1], res[0][1] === res[1][1] ? res[0][1] : 'real ' + res[0][1] + ' / 2K ' + res[1][1]);
  }
  if (fs.existsSync(f)) {
    const res = [];
    for (const h of [real.boot(), ours.boot()]) { h.mz.tape.load(fs.readFileSync(f)); T(h, 'LIMIT $9001'); T(h, 'LOAD'); waitReady(h, 30); res.push(tail(h, 3)); }
    ok('LOAD a machine-code file below LIMIT: the same error', res[0] === res[1], res[0] === res[1] ? res[0] : 'real ' + res[0] + ' / 2K ' + res[1]);
  }
  // (VERIFY: left out of the 2K BASICs, 2026-12-02)
}
// a tape with some of its copies spoilt (the checksum's last bit: 1 = the header's first copy, 2 its second, 3-4 the body's)
const spoilt = (h, f, bad) => {
  h.mz.tape.load(fs.readFileSync(f)); const pr = h.mz.tape.track.constructor.prototype, orig = pr.block; let n = 0;
  pr.block = function (d) { n++; if (!bad.includes(n)) return orig.call(this, d);
    let ones = 0; for (const v of d) { let x = v; while (x) { ones += x & 1; x >>= 1; } }
    for (const v of d) this.byte(v); this.byte((ones >> 8) & 255); this.byte((ones & 255) ^ 1); this.pulse(1); };
  h.mz.tape.build(); h.mz.tape.rewind(); pr.block = orig;
};
// 5
{
  const f = R + '/testsw/basic/TANK.mzt';
  if (fs.existsSync(f)) for (const bad of [[1], [3], [1, 2], [3, 4]]) {
    const res = [];
    for (const h of [real.boot(), ours.boot()]) { h.sec(2); spoilt(h, f, bad); T(h, 'LOAD'); waitReady(h, 120); res.push([prog(h.mz.ram), tail(h, 3)]); }
    ok('LOAD, copies ' + bad + ' wrong: the program and messages the same', res[0][0] === res[1][0] && res[0][1] === res[1][1], res[0][1] === res[1][1] ? res[0][1] : 'real ' + res[0][1] + ' / 2K ' + res[1][1]);
  }
}
// 6
{
  const f = R + '/testsw/basic/TANK.mzt';
  if (fs.existsSync(f)) for (const [name, bad] of [['the tape', []], ['the first copy wrong', [1]], ['both copies wrong', [1, 2]], ['BREAK', null]]) {
    const res = [];
    for (const h of [real.boot(), ours.boot()]) {
      h.sec(2); if (bad) spoilt(h, f, bad);
      T(h, 'LIMIT $BFFF');
      // C000h: CALL 028Eh, then HL, BC, AF kept at C030h-C035h
      [0xCD, 0x8E, 0x02, 0x22, 0x30, 0xC0, 0xED, 0x43, 0x32, 0xC0, 0xF5, 0xE1, 0x22, 0x34, 0xC0, 0xC9].forEach((b, i) => h.mz.ram[0xC000 + i] = b);
      for (let a = 0x1140; a < 0x11C0; a++) h.mz.ram[a] = 0xAA;
      T(h, 'USR($C000):PRINT "AFTER"', 0.1);
      if (!bad) { h.sec(3); h.mz.key(3, 0x80, 1); h.sec(0.2); h.mz.key(3, 0x80, 0); }
      waitReady(h, 30);
      const w = a => (h.mz.ram[a] | h.mz.ram[a + 1] << 8);
      res.push(JSON.stringify([w(0xC030).toString(16), w(0xC032).toString(16), (w(0xC034) >> 8).toString(16), w(0xC034) & (bad ? 0x41 : 0x01),   // (BREAK: Z is what was left, on the real one too)
        Buffer.from(h.mz.ram.slice(0x1140, 0x11C0)).toString('hex').slice(0, 40), tail(h, 2)]));
    }
    ok('028Eh, ' + name + ': HL, BC, A, Z and CY (BREAK: CY), 1140h, the screen the same', res[0] === res[1], res[0] === res[1] ? res[0] : 'real ' + res[0] + ' / 2K ' + res[1]);
  }
}
// 7: the rest of the line after LOAD goes on
{
  const f = R + '/testsw/basic/TANK.mzt';
  if (fs.existsSync(f)) for (const cmd of ['LOAD:PRINT "AFTER"', 'LOAD:RUN', 'LOAD:LIST 10', 'LOAD "TANK3":PRINT 1;2']) {
    const res = [];
    for (const h of [real.boot(), ours.boot()]) { h.sec(2); h.mz.tape.load(fs.readFileSync(f)); T(h, cmd); waitReady(h, 120); res.push(tail(h, 4)); }
    ok(cmd + ': the rest of the line runs, the screen the same', res[0] === res[1], res[0] === res[1] ? '' : 'real ' + res[0] + ' / 2K ' + res[1]);
  }
}
console.log(bad ? bad + ' FAILED' : 'BASIC2K TAPE OK');
process.exit(bad ? 1 : 0);
