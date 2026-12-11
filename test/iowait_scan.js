// iowait_scan.js -- how much time a program loses to the I/O wait (an IN / OUT whose 16-bit address is in the open
//   V-RAM window waits like a V-RAM access: KSTEST on a real MZ-2000, 2026-11-30).  Runs a disk with keys pressed now
//   and then (SPACE / CR / the ten-key 2 4 6 8 / Z), and reports, by port and by the address of the instruction:
//   how many I/O accesses waited and the T states lost, against all T and the V-RAM (memory) waits.
//   node test/iowait_scan.js a.d88 [secs] [model]
'use strict';
const fs = require('fs');
const { MZ } = require('../web/js/mz.js');
const file = process.argv[2], secs = +(process.argv[3] || 60), model = process.argv[4] || 'mz2000';
const mz = new MZ({ seed: 1, model });
mz.fdc.insert(0, fs.readFileSync(file), 'x');
let ioFlag = null; const byPort = {}, byPc = {}; let memWait = 0, ioWaitT = 0, ioCount = 0, ioWaited = 0;
const inW = mz.inWindow.bind(mz);
mz.inWindow = a => { const r = inW(a); ioCount++; if (r) ioFlag = { port: a & 0xff, up: a >> 8, pc: mz.cpu.pc }; return r; };
const vw = mz.vwait.bind(mz);
mz.vwait = function () {
  const t0 = mz.cpu.t; vw(); const w = mz.cpu.t - t0;
  if (ioFlag) {
    ioWaited++; ioWaitT += w;
    const k = ioFlag.port.toString(16).padStart(2, '0'); (byPort[k] = byPort[k] || [0, 0]); byPort[k][0]++; byPort[k][1] += w;
    const pk = (ioFlag.pc - 2 & 0xffff).toString(16).padStart(4, '0') + ' ' + k + ' A/B=' + ioFlag.up.toString(16);   // pc is past the 2-byte IN / OUT
    (byPc[pk] = byPc[pk] || [0, 0]); byPc[pk][0]++; byPc[pk][1] += w;
    ioFlag = null;
  } else memWait += w;
};
// keys: [row, mask]
const K = { SPACE: [3, 2], CR: [3, 4], T2: [2, 4], T4: [2, 16], T6: [2, 64], T8: [1, 1], Z: [7, 4] };
const seq = ['SPACE', 'CR', 'T8', 'T4', 'T6', 'T2', 'Z', 'SPACE'];
const step = 4e6 * 0.25;
for (let i = 0; i < secs * 4; i++) {
  const k = K[seq[i % seq.length]];
  if (i % 2 === 0) mz.key(k[0], k[1], 1);
  mz.run(step);
  if (i % 2 === 0) mz.key(k[0], k[1], 0);
}
const T = mz.cpu.t, pct = x => (100 * x / T).toFixed(2) + '%';
console.log(`${file.split('/').pop()}: ${secs} s, I/O ${ioCount}, waited ${ioWaited}, lost ${ioWaitT} T (${pct(ioWaitT)}); V-RAM memory waits ${pct(memWait)}`);
for (const [k, v] of Object.entries(byPort).sort((a, b) => b[1][1] - a[1][1])) console.log(`  port ${k}h: ${v[0]} waited, ${pct(v[1])}`);
for (const [k, v] of Object.entries(byPc).sort((a, b) => b[1][1] - a[1][1]).slice(0, 6)) console.log(`    at ${k}: ${v[0]} waited, ${pct(v[1])}`);
