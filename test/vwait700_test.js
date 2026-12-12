// vwait700_test.js -- test/hw/VWAIT700 (the V-RAM wait measured on a real MZ-700) on the player: the .mzt is what the
//   .asm assembles to, and the player's numbers.  With the real machine's numbers, put them in REAL and the test checks
//   the player against them.
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const { assemble } = require(R + '/tools/zasm.js');
const { MZ700 } = require(R + '/web/js/mz700.js');
require(R + '/web/js/mon700.js');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info !== undefined && info !== '' ? '  ' + info : '')); if (!c) bad++; };

const a = assemble(R + '/test/hw/VWAIT700.asm');
const mzt = file => {
  const h = new Uint8Array(128); h[0] = 1;
  const nm = 'VWAIT700'; for (let i = 0; i < 17; i++) h[1 + i] = i < nm.length ? nm.charCodeAt(i) : 0x0D;
  const n = a.bytes.length; h[0x12] = n & 255; h[0x13] = n >> 8; h[0x14] = a.start & 255; h[0x15] = a.start >> 8; h[0x16] = a.start & 255; h[0x17] = a.start >> 8;
  return Buffer.concat([Buffer.from(h), Buffer.from(a.bytes)]);
};
const want = mzt(), file = R + '/test/hw/VWAIT700.mzt';
if (process.argv[2] === 'write') { fs.writeFileSync(file, want); console.log('wrote ' + file); }
ok('test/hw/VWAIT700.mzt is what VWAIT700.asm assembles to', fs.existsSync(file) && Buffer.compare(fs.readFileSync(file), want) === 0, 'run: node test/vwait700_test.js write');

const run = vramWait => {
  const mz = new MZ700({ monitor: MZMON700.bytes(), seed: 1, vramWait }); mz.autoTape = false;
  mz.run(1e6); mz.ram.set(a.bytes, a.start); mz.cpu.pc = a.start;
  mz.run(MZ700.CPU_HZ * 11);
  const r = k => mz.ram[a.symbols.get(k)] | mz.ram[a.symbols.get(k) + 1] << 8;
  return { done: mz.cpu.pc === a.symbols.get('DONE') || mz.cpu.pc === a.symbols.get('DONE') + 1, res: [1, 2, 3, 4, 5, 6, 7, 8].map(i => r('RES' + i)), text: mz.screenText() };
};
const off = run(false), on = run(true);
ok('it ends in 11 s and shows its numbers', on.done && off.done && /DONE/.test(on.text), on.res.join(' '));
const [ram, vram, vblk, rom, vrd, vbram, romf, ramf] = on.res;
ok('without the wait: V-RAM as fast as the RAM', off.res[1] === off.res[0] && off.res[4] === off.res[0], off.res.join(' '));
ok('with them: V-RAM writes and reads at 0.43 of the RAM, the same in the vertical blanking, the ROM 1 T a byte', Math.abs(vram / ram - 0.43) < 0.01 && vrd === vram && vblk < 0.45 * vbram && rom < ram, on.res.join(' '));
ok('8 CALLs a turn: a RET fetched from the ROM 1 T slower', romf < ramf && Math.abs(ramf * 258 / 266 - romf) < 30, romf + ' ' + ramf);
// the real MZ-700's numbers (seiji's machine): [RAM, VRAM, VBLK, ROM, VRD, VB-R, ROMF, RAMF]
const REAL = [36550, 15720, 3720, 33792, 15720, 9048, 13466, 13884];   // 2026-12-11, seiji's MZ-700 (V2; photos in the project thread)
if (REAL) ok('the player\'s numbers within 2 % of the real machine\'s', REAL.every((v, i) => Math.abs(on.res[i] - v) <= 0.02 * v), on.res.join(' ') + ' / ' + REAL.join(' '));
else console.log('skip: no real MZ-700 numbers yet (REAL)');
console.log(bad ? 'FAILED: ' + bad : 'vwait700: all OK');
process.exit(bad ? 1 : 0);
