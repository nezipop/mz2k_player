// vram_speed.js -- how much the V-RAM wait slows simple loops, against XELARION's measurements on the real MZ-2200
//   (docs/01 section 4 of the library: real / no-wait model, normalised by the RAM->RAM line).
'use strict';
const { MZ } = require('../web/js/mz.js');
const tests = {
  'LDIR screen->screen': { real: 0.575, code: [0x21, 0x00, 0xC0, 0x11, 0x00, 0xC1, 0x01, 0x30, 0x00, 0xED, 0xB0] },
  'RAM->RAM (LDIR)': { real: 1.0, code: [0x21, 0x00, 0x80, 0x11, 0x00, 0x81, 0x01, 0x30, 0x00, 0xED, 0xB0] },
  'read only': { real: 0.570, code: [0x21, 0x00, 0xC0, 0x06, 0x30, 0x7E, 0x23, 0x10, 0xFC] },
  'write 1 byte at a time': { real: 0.573, code: [0x21, 0x00, 0xC0, 0x06, 0x30, 0x77, 0x23, 0x10, 0xFC] },
  'PUSH only': { real: 0.693, code: [0x31, 0x30, 0xC0].concat(Array(24).fill(0xE5)) },
};
for (const [name, tst] of Object.entries(tests)) {
  const r = {};
  for (const wait of [false, true]) {
    const mz = new MZ(Object.assign({ vramWait: wait, seed: 1 }, JSON.parse(process.env.TIMING || '{}'))); mz.iplPending = false; mz.iplMode = false; mz.cpu.reset();
    const prog = [0x3E, 0x80, 0xD3, 0xE8, 0x3E, 0x01, 0xD3, 0xF7];   // the graphics window, plane 1
    const loop = 0x100 + prog.length;
    const code = prog.concat(tst.code, [0xC3, loop & 255, loop >> 8]);
    mz.ram.set(code, 0x100); mz.cpu.pc = 0x100;
    let n = 0; const end = 4000000 * 0.5;
    while (mz.cpu.t < end) { mz.cpu.step(); if (mz.cpu.pc === loop) n++; }
    r[wait] = n;
  }
  console.log(name.padEnd(24), 'no wait', String(r.false).padStart(5), ' wait', String(r.true).padStart(5), ' ratio', (r.true / r.false).toFixed(3), ' real', tst.real.toFixed(3));
}
