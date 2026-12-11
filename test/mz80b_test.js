// mz80b_test.js -- the MZ-80B checks with the user's software in testsw/ (not distributed):
//   80B.d88 (DISK-STARTUP menu -> SPACE-BEE), SUPER_HERI.dat (SB-5520 + program, started at 1300h), RALLYX.mzt (loaded by that SB-5520),
//   SB5510.mzf + COPE.mzt (BASIC from tape; the program LOADs its machine code),
//   SB5520.mzt + INVADER.mzt (a 9000h tape started over the monitor SB-1520), GAL1.mzt (BASIC loader)
'use strict';
const fs = require('fs');
const { MZ } = require('../web/js/mz.js');
const { png } = require('./run.js');
const S = __dirname + '/../testsw/', font = { rom: fs.readFileSync(__dirname + '/../rom/FONT.ROM') };
const KM = {}; 'ABCDEFG'.split('').forEach((c, i) => KM[c] = [4, 1 << (i + 1)]); 'HIJKLMNO'.split('').forEach((c, i) => KM[c] = [5, 1 << i]);
'PQRSTUVW'.split('').forEach((c, i) => KM[c] = [6, 1 << i]); 'XYZ'.split('').forEach((c, i) => KM[c] = [7, 1 << i]); KM[' '] = [3, 2]; KM['\r'] = [3, 4];
function rig(mz) {
  const sec = s => mz.run(4e6 * s);
  const type = s => { for (const ch of s) { const k = KM[ch]; mz.key(k[0], k[1], 1); sec(0.05); mz.key(k[0], k[1], 0); sec(0.05); } };
  const screen = () => { let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < 40; c++) { const ch = mz.txt[r * 40 + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } if (l.trim()) t += l.trimEnd() + '\n'; } return t; };
  const shot = f => { const px = new Uint32Array(640 * 400); mz.render400(px, font, 'green'); png(f, 640, 400, px); };
  const wait = (str, max) => { for (let i = 0; i < max * 4; i++) { if (screen().includes(str)) return true; sec(0.25); } return false; };
  return { sec, type, screen, shot, wait };
}
let ok = true;
{ // the disk
  const mz = new MZ({ model: 'mz80b', seed: 3 }); mz.fdc.insert(0, fs.readFileSync(S + '80B.d88'));
  const r = rig(mz); r.sec(3);
  const a = r.screen().includes('DISK-STARTUP');
  for (let i = 0; i < 7; i++) { mz.key(3, 8, 1); r.sec(0.1); mz.key(3, 8, 0); r.sec(0.3); }
  mz.key(3, 4, 1); r.sec(0.1); mz.key(3, 4, 0);
  r.sec(12); const g = mz.gram[0].filter(x => x).length, b = g > 300; r.shot('/tmp/80b_spacebee.png');   // the game draws its text in G-RAM
  console.log('80B.d88: menu', a ? 'OK' : 'NG', '/ SPACE-BEE', b ? 'OK' : 'NG', '(disk reads ' + mz.fdc.reads + ')'); ok = ok && a && b;
}
{ // the snapshot and the tape
  const mz = new MZ({ model: 'mz80b', seed: 3 }); mz.loadSnapshot(fs.readFileSync(S + 'SUPER_HERI.dat')); mz.cpu.pc = 0x1300;
  const r = rig(mz); r.sec(1); r.type('RUN\r'); r.sec(5);
  const a = r.screen().includes('HIT SPACE KEY'); r.shot('/tmp/80b_heli.png');
  mz.tape.load(fs.readFileSync(S + 'RALLYX.mzt'));
  mz.key(3, 0x80, 1); r.sec(0.2); mz.key(3, 0x80, 0); r.sec(1);   // BREAK
  r.type('\rNEW\rLOAD\r');
  for (let i = 0; i < 300 && !/LOADING[^\n]*\nReady/.test(r.screen()); i++) r.sec(1);
  const b = /LOADING "RALLYX/.test(r.screen());
  r.type('RUN\r'); for (let i = 0; i < 150 && !r.screen().includes('(Y/N)'); i++) r.sec(1);
  r.type('Y\r'); r.wait('PUSH SPACE', 20); mz.key(3, 2, 1); r.sec(0.2); mz.key(3, 2, 0);
  r.sec(4); const c = mz.gram[0].filter(x => x).length > 2000 || mz.gram[1].filter(x => x).length > 2000; r.shot('/tmp/80b_rallyx.png');
  console.log('SUPER_HERI.dat:', a ? 'OK' : 'NG', '/ RALLYX.mzt LOAD', b ? 'OK' : 'NG', '/ RALLY-X game', c ? 'OK' : 'NG'); ok = ok && a && b && c;
}
if (fs.existsSync(S + 'SB5510.mzf') && fs.existsSync(S + 'COPE.mzt')) { // SB-5510 from tape, then a BASIC program that LOADs its machine code (needs REW to back up only a little)
  const mz = new MZ({ model: 'mz80b', seed: 3 }); mz.tape.load(fs.readFileSync(S + 'SB5510.mzf'));
  const r = rig(mz); const a = r.wait('Ready', 20);
  mz.tape.load(fs.readFileSync(S + 'COPE.mzt')); r.type('LOAD\r');
  for (let i = 0; i < 120 && !/LOADING[^\n]*\nReady/.test(r.screen()); i++) r.sec(1);
  r.type('RUN\r'); r.sec(110); mz.key(3, 4, 1); r.sec(0.5); mz.key(3, 4, 0); r.sec(6);
  const b = mz.gram[0].filter(x => x).length > 1000; r.shot('/tmp/80b_cope.png');
  console.log('SB5510.mzf:', a ? 'OK' : 'NG', '/ COPE.mzt (LOAD from the program) game', b ? 'OK' : 'NG'); ok = ok && a && b;
}
if (fs.existsSync(S + 'SB5520.mzt') && fs.existsSync(S + 'INVADER.mzt')) { // SB-5520 (monitor SB-1520), then a tape for 9000h started from the IPL over that monitor
  const mz = new MZ({ model: 'mz80b', seed: 3 }); mz.tape.load(fs.readFileSync(S + 'SB5520.mzt'));
  const r = rig(mz); const a = r.wait('SB-5520', 10) && r.wait('Ready', 10);
  mz.tape.load(fs.readFileSync(S + 'INVADER.mzt')); mz.iplReset(); r.sec(3);
  const b = r.screen().includes('PUSH CR'); mz.key(3, 4, 1); r.sec(0.4); mz.key(3, 4, 0); r.sec(5);
  const c = mz.gram[0].filter(x => x).length > 500; r.shot('/tmp/80b_invader.png');
  console.log('SB5520.mzt:', a ? 'OK' : 'NG', '/ INVADER.mzt over SB-1520: title', b ? 'OK' : 'NG', '/ game', c ? 'OK' : 'NG'); ok = ok && a && b && c;
  if (fs.existsSync(S + 'GAL1.mzt')) { // a BASIC loader that pokes the machine code (Galaxian, written with Claude Code)
    mz.iplReset(); mz.tape.load(fs.readFileSync(S + 'SB5520.mzt')); r.wait('Ready', 10);
    mz.tape.load(fs.readFileSync(S + 'GAL1.mzt')); r.type('LOAD\r');
    for (let i = 0; i < 120 && !/LOADING[^\n]*\nReady/.test(r.screen()); i++) r.sec(1);
    r.type('RUN\r'); r.wait('(Y/N)', 150); r.type('Y\r'); const d = r.wait('PRESS SPACE', 30);
    mz.key(3, 2, 1); r.sec(0.3); mz.key(3, 2, 0); r.sec(3); const e = r.screen().includes('SC 0'); r.shot('/tmp/80b_galaxian.png');
    console.log('GAL1.mzt: title', d ? 'OK' : 'NG', '/ game', e ? 'OK' : 'NG'); ok = ok && d && e;
  }
}
process.exit(ok ? 0 : 1);
