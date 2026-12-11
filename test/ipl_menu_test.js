// ipl_menu_test.js -- the built-in IPL against a real IPL ROM: the screens of the menu, a boot from drive 2, a disk that
//   is not a master, C without a tape, a tape put in afterwards, and a tape of mode 2.
//   node test/ipl_menu_test.js [mz80b|mz2200|mz2000] [IPL ROM]
//   (ROMs looked for: MZ-80B rom80b/eu/IPL.rom, rom80b/IPL.rom; MZ-2200 rom2200/IPL.ROM; MZ-2000 rom/IPL.ROM.
//    Without one, only the built-in is shown)
'use strict';
const fs = require('fs'), path = require('path');
const { MZ } = require('../web/js/mz.js');
const R = path.join(__dirname, '..');
const model = process.argv[2] || 'mz80b';
const look = { mz80b: ['/rom80b/eu/IPL.rom', '/rom80b/IPL.rom'], mz2200: ['/rom2200/IPL.ROM'], mz2000: ['/rom/IPL.ROM'] }[model].map(p => R + p);
const romPath = [process.argv[3]].concat(look).find(p => p && fs.existsSync(p));
function scr(mz) {
  const o = [];
  for (let r = 0; r < 8; r++) { let l = ''; for (let c = 0; c < 40; c++) { const ch = mz.txt[r * 40 + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : (ch ? '.' : ' '); } if (l.trim()) o.push(r + ': ' + l.trimEnd()); }
  return o.join('\n');
}
function press(mz, row, mask, secs) { mz.run(4e6 * 0.3); mz.key(row, mask, 1); mz.run(4e6 * 0.2); mz.key(row, mask, 0); mz.run(4e6 * (secs || 0.5)); }
function notMaster() {   // LIEBEL.d88 with record 0 spoilt (the data in a D88 are inverted)
  const d = Buffer.from(fs.readFileSync(R + '/test/disks/LIEBEL.d88'));
  d[d.indexOf(Buffer.from([...'IPLPRO'].map(c => c.charCodeAt(0) ^ 0xff)))] = 'X'.charCodeAt(0) ^ 0xff;
  return d;
}
function run(rom) {
  const out = [], mk = () => new MZ({ model, seed: 7, ipl: rom });
  let mz = mk(); mz.run(4e6 * 3); out.push('no disk\n' + scr(mz));
  press(mz, 4, 0x40); out.push('F\n' + scr(mz));
  mz.fdc.insert(1, fs.readFileSync(R + '/test/disks/PLANETEST.d88'), 'p');
  press(mz, 8, 0x04, 3); out.push('2 (a disk in drive 2): IPL mode ' + mz.iplMode + ', cylinders ' + mz.fdc.cyl.join(','));
  mz = mk(); mz.fdc.insert(0, notMaster(), 'n'); mz.run(4e6 * 4); out.push('not master\n' + scr(mz));
  press(mz, 4, 0x08, 1); out.push('C without a tape\n' + scr(mz));
  mz.tape.load(fs.readFileSync(R + '/test/hw/VRAMTEST.mzt'), true); mz.run(4e6 * 25);
  out.push('a tape put in\n' + scr(mz) + '\nIPL mode ' + mz.iplMode + ', E0h ' + mz.pa.toString(16) + ', F4h ' + mz.f4);
  mz = mk(); const bad = Buffer.from(fs.readFileSync(R + '/test/hw/VRAMTEST.mzt')); bad[0] = 2; mz.tape.load(bad, true);
  mz.run(4e6 * 3); press(mz, 4, 0x08, 25); out.push('a tape of mode 2\n' + scr(mz));
  return out;
}
const J = run(null);
console.log(model + (romPath ? ': ' + path.relative(R, romPath) : ''));
if (!romPath) { console.log(J.join('\n--\n')); console.log('(no MZ-80B IPL ROM: only the built-in IPL)'); process.exit(0); }
const Rr = run(fs.readFileSync(romPath));
let bad = 0;
for (let i = 0; i < J.length; i++) {
  const same = J[i] === Rr[i]; if (!same) bad++;
  console.log((same ? 'SAME  ' : 'DIFF  ') + J[i].split('\n')[0]);
  if (!same) console.log('  ROM:\n' + Rr[i] + '\n  built-in:\n' + J[i]);
}
console.log(bad ? bad + ' different' : 'ALL SAME');
