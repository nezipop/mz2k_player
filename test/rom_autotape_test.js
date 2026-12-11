// rom_autotape_test.js -- the IPL ROM starts a tape by itself (romAutoTape, 2026-12-01): with a tape and no disk in
//   drive 1 the player holds C for the ROM until the tape runs.  Off: the ROM's menu, as before.  A disk in drive 1
//   still boots first.  A tape put in while the menu is up is started too.  The MZ-80B ROM as well.
//   node test/rom_autotape_test.js   (needs rom/IPL.ROM; rom80b/IPL.rom for the MZ-80B part)
'use strict';
const fs = require('fs'), path = require('path');
const { MZ } = require('../web/js/mz.js');
const R = path.join(__dirname, '..');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!c) bad++; };
const scr = mz => String.fromCharCode(...mz.txt.slice(0, 400)).replace(/[^ -~]/g, ' ').replace(/\s+/g, ' ').trim();
const tape = R + '/test/hw/VRAMTEST.mzt';
function boot(model, rom, opt) {
  const mz = new MZ({ model, seed: 7, ipl: fs.readFileSync(rom), romAutoTape: opt.auto });
  if (opt.disk) mz.fdc.insert(0, fs.readFileSync(R + '/test/disks/PLANETEST.d88'), 'p');
  if (opt.tapeFirst) mz.tape.load(fs.readFileSync(opt.tapeFile || tape), true);
  mz.run(4e6 * (opt.before || 3));
  if (opt.tapeLater) { mz.tape.load(fs.readFileSync(opt.tapeFile || tape), true); }
  let t = 0; while (t < (opt.secs || 40) && mz.iplMode) { mz.run(4e6 * 0.5); t += 0.5; }
  return { mz, t, s: scr(mz) };
}
if (!fs.existsSync(R + '/rom/IPL.ROM')) { console.log('no rom/IPL.ROM: skipped'); process.exit(0); }
const rom = R + '/rom/IPL.ROM';
let r = boot('mz2000', rom, { auto: true, tapeFirst: true });
ok('on: a tape and no disk boots from the tape', !r.mz.iplMode, 'after ' + r.t + ' s, keys ' + r.mz.keys[4]);
r = boot('mz2000', rom, { auto: false, tapeFirst: true, secs: 6 });
ok('off: the ROM menu waits', r.mz.iplMode && /Press F or C/.test(r.s), r.s.slice(0, 40));
r = boot('mz2000', rom, { auto: true, tapeFirst: true, disk: true, secs: 6 });
ok('on: a disk in drive 1 boots first', !r.mz.iplMode && !r.mz.tape.playing && r.mz.fdc.cyl[0] >= 0, 'tape playing ' + r.mz.tape.playing);
r = boot('mz2000', rom, { auto: true, tapeLater: true, before: 4 });
ok('on: a tape put in at the menu is started', !r.mz.iplMode, 'after ' + r.t + ' s');
// a tape the ROM cannot load (mode 2): the menu comes back and stays (no endless retry)
{ const bad2 = Buffer.from(fs.readFileSync(tape)); bad2[0] = 2; const f = '/tmp/mode2.mzt'; fs.writeFileSync(f, bad2);
  r = boot('mz2000', rom, { auto: true, tapeFirst: true, tapeFile: f, secs: 30 });
  ok('on: a tape of mode 2: C let go once the tape runs (no endless retry)', r.mz.iplMode && r.mz.autoTapeDone && !r.mz.autoTapeKey() && !(r.mz.keyData() === 0xF7), r.s.slice(0, 50)); }
const r80 = [R + '/rom80b/eu/IPL.rom', R + '/rom80b/IPL.rom'].find(p => fs.existsSync(p));
if (r80 && fs.existsSync(R + '/testsw/RUPTUS.mzt')) {
  r = boot('mz80b', r80, { auto: true, tapeFirst: true, tapeFile: R + '/testsw/RUPTUS.mzt', secs: 80 });
  ok('MZ-80B ROM: RUPTUS boots from the tape', !r.mz.iplMode, 'after ' + r.t + ' s');
}
console.log(bad ? bad + ' FAILED' : 'ROM AUTO TAPE OK');
