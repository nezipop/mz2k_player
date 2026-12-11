// ipl_compare.js -- boot the same D88 with the real IPL ROM and with the built-in IPL; compare the state at NST.
//   node test/ipl_compare.js disk.d88
'use strict';
const fs = require('fs');
const { MZ } = require('../web/js/mz.js');
const d88 = fs.readFileSync(process.argv[2]);
function boot(ipl) {
  const mz = new MZ({ ipl, seed: 7 }); mz.fdc.insert(0, d88);
  let snap = null;
  mz.onreset = k => { if (k === 'nst' && !snap) snap = { t: mz.cpu.t, ram: mz.ram.slice(), txt: mz.txt.slice(), g: mz.gram.map(p => p.slice()), ports: { e8: mz.e8, pa: mz.pa, pc: mz.pc, f4: mz.f4, f5: mz.f5, f6: mz.f6, f7: mz.f7, sp: mz.cpu.sp }, fdc: { cyl: mz.fdc.cyl[0], tr: mz.fdc.trackReg, sec: mz.fdc.sector, side: mz.fdc.side, motor: mz.fdc.motor } }; };
  while (!snap && mz.cpu.t < 4000000 * 30) mz.run(10000);
  return snap;
}
const R = boot(fs.readFileSync(__dirname + '/../rom/IPL.ROM')), J = boot(null);
if (!R || !J) { console.log('no NST', !!R, !!J); process.exit(1); }
console.log('NST at', (R.t / 4e6).toFixed(2), 's (ROM) /', (J.t / 4e6).toFixed(2), 's (built-in)');
const diff = (a, b) => { const d = []; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d.push(i); return d; };
const dr = diff(R.ram, J.ram);
console.log('RAM differences:', dr.length, dr.length ? 'from ' + dr[0].toString(16) + ' to ' + dr[dr.length - 1].toString(16) + ': ' + dr.slice(0, 16).map(i => i.toString(16) + '=' + R.ram[i].toString(16) + '/' + J.ram[i].toString(16)).join(' ') : '');
console.log('text differences:', diff(R.txt, J.txt).length, ' G-RAM differences:', R.g.map((p, i) => diff(p, J.g[i]).length).join('/'));
console.log('ports ROM', JSON.stringify(R.ports), '\n  built-in', JSON.stringify(J.ports));
console.log('fdc ROM', JSON.stringify(R.fdc), '\n  built-in', JSON.stringify(J.fdc));
