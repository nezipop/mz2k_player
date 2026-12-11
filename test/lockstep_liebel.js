// lockstep_liebel.js -- (uses the old machine test/mz2000_old.js; 2026-11-27 result: 600 s, 270 M instructions, all registers same; RAM differs only at
//   BFE0h by bit 3 = a pushed F; the old core did not make bits 3/5 or the H flag of ADC/SBC/ADD HL)
//   run LIEBEL.d88 on the old Z80 core (test/z80_old.js) and the new one side by side,
//   compare every instruction (PC, T states, registers; F without bits 3/5, which the old core did not make),
//   and at the end the memory, G-RAM, text V-RAM and the disk.   node test/lockstep_liebel.js [seconds]
'use strict';
const fs = require('fs');
const { MZ2000 } = require('./mz2000_old.js');
const { Z80: OldZ80 } = require('./z80_old.js');
const secs = +(process.argv[2] || 120);
const d88 = fs.readFileSync(__dirname + '/disks/LIEBEL.d88');
const A = new MZ2000(d88, { seed: 1 }), B = new MZ2000(d88, { seed: 1 });
const old = new OldZ80(B.cpu.m, B.cpu.io); old.pc = B.cpu.pc; B.cpu = old;
// the old core read the timer at the start of IN A,(n); the new one at the real time (start + 8)
const ainp = A.cpu.io.inp; A.cpu.io.inp = p => { if ((p & 255) !== 0xE5) return ainp(p); A.cpu.t -= 8; const v = ainp(p); A.cpu.t += 8; return v; };
let nsp = 0; A.onspeaker = () => nsp++; let osp = 0; B.onspeaker = () => osp++;
// key script: (second, row, mask, down) -- SPACE (row 3 bit 1) and the ten-key 2 / 6 (row 2 bits 2 / 6)
const keys = [];
for (let s = 5; s < secs; s += 7) { keys.push([s, 3, 2, 1], [s + 0.2, 3, 2, 0]); keys.push([s + 2, 2, 0x40, 1], [s + 2.3, 2, 0x40, 0]); keys.push([s + 4, 2, 4, 1], [s + 4.1, 2, 4, 0]); }
const end = secs * 4000000;
let ki = 0, n = 0;
const regs = c => [c.pc, c.t, c.a, c.f & 0xc7, c.b, c.c, c.d, c.e, c.h, c.l, c.sp, c.ix, c.iy, c.a_, c.f_ & 0xc7, c.b_, c.c_, c.d_, c.e_, c.h_, c.l_];
const t0 = Date.now();
while (A.cpu.t < end) {
  while (ki < keys.length && keys[ki][0] * 4000000 <= A.cpu.t) { const k = keys[ki++]; A.key(k[1], k[2], k[3]); B.key(k[1], k[2], k[3]); }
  const prevpc = B.cpu.pc; B.cpu.step(); while (A.cpu.t < B.cpu.t) A.cpu.step(); n++;   // the old core runs LDIR in one step
  {
    const ra = regs(A.cpu), rb = regs(B.cpu);
    for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) {
      fs.writeFileSync('/tmp/ram.bin', A.ram); console.log('prev pc', prevpc.toString(16)); console.log('DIFFERENT after', n, 'instructions, item', i, 'new', ra.map(v => v.toString(16)).join(' '), '\n old', rb.map(v => v.toString(16)).join(' '));
      process.exit(1);
    }
  }
}
const eq = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
const same = eq(A.ram, B.ram) && A.gram.every((p, i) => eq(p, B.gram[i])) && eq(A.txt, B.txt) && eq(A.fdc.d, B.fdc.d);
if (!same) { const d = []; for (let i = 0; i < 65536; i++) if (A.ram[i] !== B.ram[i]) d.push(i.toString(16) + ':' + A.ram[i].toString(16) + '/' + B.ram[i].toString(16)); console.log('ram diffs', d.length, d.slice(0, 20).join(' ')); for (let p = 0; p < 3; p++) console.log('gram', p, eq(A.gram[p], B.gram[p])); console.log('txt', eq(A.txt, B.txt), 'disk', eq(A.fdc.d, B.fdc.d)); }
console.log(`${secs} s = ${A.cpu.t} T, ${n} instructions: registers same at every step; speaker writes ${nsp}/${osp}; memory, G-RAM, text, disk ${same ? 'SAME' : 'DIFFERENT'}; disk reads ${A.fdc.reads} writes ${A.fdc.writes}; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(same && nsp === osp ? 0 : 1);
