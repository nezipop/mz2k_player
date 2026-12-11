// ext_devices_test.js -- the expansion devices (2026-12-01): the printer (FEh / FFh, BASIC's PRINT/P), the MZ-1R12
//   CMOS RAM (F8h-FAh, and booting from it with '/' held: the IPL ROMs and the player's IPL), the MZ-1R13 kanji ROM
//   board (B8h-BBh).  Without them the ports read FFh as before.
//   node test/ext_devices_test.js   (BASIC parts need rom/BASIC.mzt, testsw/SB5520.mzt; ROM parts rom/IPL.ROM, rom80b/IPL.rom)
'use strict';
const fs = require('fs'), path = require('path');
const { MZ } = require('../web/js/mz.js');
const R = path.join(__dirname, '..');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!c) bad++; };
const has = f => fs.existsSync(R + '/' + f);
// ---- nothing attached ----
{ const mz = new MZ({ seed: 1 }); const v = [0xF8, 0xF9, 0xFE, 0xB8, 0xB9, 0xBA, 0xBB].map(p => mz.inp(p));
  ok('nothing attached: F8h F9h FEh B8h-BBh read FFh', v.every(x => x === 0xff), v.map(x => x.toString(16)).join(' ')); }
// ---- the printer, through BASIC ----
function basic(model, file, printer) {
  const mz = new MZ({ model, seed: 5, printer }); mz.tape.load(fs.readFileSync(R + '/' + file));
  const out = []; mz.onprint = b => out.push(b);
  const KM = {}; 'ABCDEFG'.split('').forEach((c, i) => KM[c] = [4, 1 << (i + 1)]); 'HIJKLMNO'.split('').forEach((c, i) => KM[c] = [5, 1 << i]);
  'PQRSTUVW'.split('').forEach((c, i) => KM[c] = [6, 1 << i]); 'XYZ'.split('').forEach((c, i) => KM[c] = [7, 1 << i]);
  '01234567'.split('').forEach((c, i) => KM[c] = [8, 1 << i]); KM['8'] = [9, 1]; KM['9'] = [9, 2]; KM[' '] = [3, 2]; KM['\r'] = [3, 4]; KM['/'] = [4, 1];
  const sec = s => mz.run(4e6 * s);
  const type = s => { for (const ch of s) { const k = KM[ch]; mz.key(k[0], k[1], 1); sec(0.05); mz.key(k[0], k[1], 0); sec(0.05); } };
  const screen = () => { let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < 40; c++) { const ch = mz.txt[r * 40 + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ' '; } if (l.trim()) t += l.trimEnd() + '\n'; } return t; };
  for (let i = 0; i < 900 && !/Ready\n$/.test(screen()); i++) sec(0.1);
  type('PRINT/P 12\rPRINT/P 3456\r'); sec(2);
  return { out, s: screen() };
}
if (has('rom/BASIC.mzt')) {
  const r = basic('mz2000', 'rom/BASIC.mzt', true), txt = String.fromCharCode(...r.out);
  ok('MZ-1Z001 PRINT/P: the printer got the numbers', /12/.test(txt) && /3456/.test(txt), JSON.stringify(txt));
  ok('MZ-1Z001 PRINT/P: back to Ready, no error', /PRINT\/P 3456\nReady\n$/.test(r.s) && !/Error/.test(r.s));
}
if (has('testsw/SB5520.mzt')) {
  const r = basic('mz80b', 'testsw/SB5520.mzt', true), txt = String.fromCharCode(...r.out);
  ok('MZ-80B SB-5520 PRINT/P: the printer got the numbers', /12/.test(txt) && /3456/.test(txt), JSON.stringify(txt));
}
// ---- MZ-1R12 ----
{ const mz = new MZ({ seed: 1, sram: new Uint8Array(32768).fill(0xff) });
  mz.outp(0xF8, 0x12); mz.outp(0xF9, 0x34); for (const b of [1, 2, 3]) mz.outp(0xFA, b);
  ok('MZ-1R12: FAh writes at the counter and counts up', mz.sram[0x1234] === 1 && mz.sram[0x1236] === 3 && mz.sramAddr === 0x1237);
  mz.outp(0xF8, 0x92); mz.outp(0xF9, 0x35); const a = mz.inp(0xF9), b = mz.inp(0xF9);
  ok('MZ-1R12: F9h reads and counts up (32 KB: 9235h = 1235h)', a === 2 && b === 3);
  mz.inp(0xF8); ok('MZ-1R12: reading F8h sets the counter to 0', mz.sramAddr === 0);
  let w = 0; mz.onsram = () => w++; mz.outp(0xFA, 9); ok('MZ-1R12: onsram after a write', w === 1 && mz.sram[0] === 9); }
// a program for 0000h: 00 (the mark the IPL looks for), LD A,4Fh; LD (9000h),A; JR $
const img = new Uint8Array(32768).fill(0xff); img.set([0x00, 0x3E, 0x4F, 0x32, 0x00, 0x90, 0x18, 0xFE]);
function sramBoot(model, rom, slash, image) {
  const mz = new MZ({ model, seed: 1, ipl: rom ? fs.readFileSync(R + '/' + rom) : null, sram: image || img });
  if (slash) mz.key(4, 0x01, 1); mz.run(4e6 * 1); mz.key(4, 0x01, 0); mz.run(4e6 * 2);
  return mz;
}
for (const [model, rom] of [['mz2000', null], ['mz2000', 'rom/IPL.ROM'], ['mz80b', null], ['mz80b', 'rom80b/IPL.rom']]) {
  if (rom && !has(rom)) continue;
  let mz = sramBoot(model, rom, true);
  ok(`${model} ${rom ? 'IPL ROM' : 'built-in IPL'}: '/' boots the MZ-1R12`, !mz.iplMode && mz.ram[0x9000] === 0x4F && mz.cpu.pc >= 6 && mz.cpu.pc <= 7, 'pc ' + mz.cpu.pc.toString(16));
  mz = sramBoot(model, rom, false); ok(`${model} ${rom ? 'IPL ROM' : 'built-in IPL'}: without '/' it does not`, mz.ram[0x9000] !== 0x4F);
  const notMark = img.slice(); notMark[0] = 0xC3; mz = sramBoot(model, rom, true, notMark);
  ok(`${model} ${rom ? 'IPL ROM' : 'built-in IPL'}: '/' with a first byte not 00h: no boot`, mz.ram[0x9000] !== 0x4F);
}
// ---- MZ-1R13 ----
{ const kan = new Uint8Array(131072), dic = new Uint8Array(16384);
  for (let i = 0; i < kan.length; i++) kan[i] = (i * 7 + (i >> 8)) & 0xff; for (let i = 0; i < dic.length; i++) dic[i] = (i * 13 + 5) & 0xff;
  const rev = v => { let r = 0; for (let b = 0; b < 8; b++) if (v & (1 << b)) r |= 0x80 >> b; return r; };
  const mz = new MZ({ seed: 1, kanji: kan, kanjiDic: dic });
  mz.outp(0xB8, 0x34); mz.outp(0xB9, 0x92); mz.outp(0xBA, 1);
  const a = 0x9234, r = [mz.inp(0xB8), mz.inp(0xB9), mz.inp(0xB8), mz.inp(0xBA), mz.inp(0xBB)];
  ok('MZ-1R13: B8h even byte, B9h odd byte then +1', r[0] === kan[(a << 1) & 0x1ffff] && r[1] === kan[((a << 1) | 1) & 0x1ffff] && r[2] === kan[((a + 1) << 1) & 0x1ffff]);
  ok('MZ-1R13: BAh / BBh bit-reversed', r[3] === rev(kan[((a + 1) << 1) & 0x1ffff]) && r[4] === rev(kan[(((a + 1) << 1) | 1) & 0x1ffff]) && mz.kanjiAddr === a + 2);
  mz.outp(0xBB, 0); ok('MZ-1R13: BBh write = address + 1', mz.kanjiAddr === a + 3);
  mz.outp(0xBA, 0); mz.outp(0xB8, 0x10); mz.outp(0xB9, 0x00);
  ok('MZ-1R13: BAh bit 0 = 0 selects the dictionary', mz.inp(0xB8) === dic[0x20] && mz.inp(0xB9) === dic[0x21]);
  const m80 = new MZ({ model: 'mz80b', seed: 1, kanji: kan }); ok('MZ-80B: no kanji board', m80.inp(0xB8) === 0xff); }
// ---- a state keeps the CMOS RAM ----
(async () => {
  const St = require('../web/js/state.js');
  const mz = new MZ({ seed: 1, sram: img.slice(), printer: true }); mz.outp(0xF8, 0x01); mz.outp(0xF9, 0x00); mz.outp(0xFA, 0x5A);
  const st = await St.read(await St.save(mz, {})); const m2 = new MZ({ seed: 1, printer: true }); St.apply(m2, st);
  ok('a state keeps the MZ-1R12 contents and counter', m2.sram && m2.sram[0x100] === 0x5A && m2.sramAddr === 0x101 && m2.printerOn);
  console.log(bad ? bad + ' FAILED' : 'EXT DEVICES OK');
})();
