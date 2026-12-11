// zex.js -- run a CP/M .com (ZEXDOC / ZEXALL) on the Z80 core.   node test/zex.js path/to/zexdoc.com
//   BDOS: function 2 (print E) and 9 (print the string at DE up to '$').  JP 0000h ends the run.
'use strict';
const fs = require('fs');
const { Z80 } = require('../web/js/z80.js');
const file = process.argv[2];
const mem = new Uint8Array(65536);
mem.set(fs.readFileSync(file), 0x100);
mem[0] = 0x76;                                // HALT at 0: the end
mem[5] = 0xC3; mem[6] = 0x00; mem[7] = 0xFE;  // JP FE00h (programs read 0006h for the top of memory)
mem[0xFE00] = 0xC9;                           // RET
const cpu = new Z80({ rd: a => mem[a], wr: (a, v) => { mem[a] = v; } }, { inp: () => 0xff, outp: () => {} });
cpu.pc = 0x100; cpu.sp = 0xFE00;
let out = '';
const t0 = Date.now();
for (;;) {
  if (cpu.pc === 5) {
    if (cpu.c === 2) out += String.fromCharCode(cpu.e);
    else if (cpu.c === 9) { for (let a = cpu.de; mem[a] !== 0x24; a = (a + 1) & 0xffff) out += String.fromCharCode(mem[a]); }
    const nl = out.lastIndexOf('\n');
    if (nl >= 0) { process.stdout.write(out.slice(0, nl + 1)); out = out.slice(nl + 1); }
  }
  if (cpu.pc === 0) break;
  cpu.step();
}
process.stdout.write(out + '\n');
console.log('T states: ' + cpu.t + '  (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s, ' + (cpu.t / (Date.now() - t0) / 1000).toFixed(1) + ' M T/s)');
