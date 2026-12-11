// kanji_rom_test.js -- the real MZ-1R13 ROMs (rom/KANJI.ROM 128 KB, rom/KANJIDIC.ROM 16 KB; the author's, 2026-12-01):
//   a Z80 program in the player reads glyphs through BAh / BBh (bit-reversed: bit 0 = left, as G-RAM wants) and puts
//   them in G-RAM: a row of symbols, kana and the first kanji.  Every byte read must match the ROM; the screen is saved
//   to /tmp/kanji_rom.png to look at.  The dictionary is read back whole through B8h / B9h.
//   node test/kanji_rom_test.js   (needs rom/KANJI.ROM and rom/KANJIDIC.ROM; skipped without them)
'use strict';
const fs = require('fs'), path = require('path');
const { MZ } = require('../web/js/mz.js');
const R = path.join(__dirname, '..', 'rom');
if (!fs.existsSync(R + '/KANJI.ROM') || !fs.existsSync(R + '/KANJIDIC.ROM')) { console.log('no rom/KANJI.ROM, rom/KANJIDIC.ROM: skipped'); process.exit(0); }
const kan = fs.readFileSync(R + '/KANJI.ROM'), dic = fs.readFileSync(R + '/KANJIDIC.ROM');
const mz = new MZ({ seed: 1, kanji: new Uint8Array(kan), kanjiDic: new Uint8Array(dic) });
// which glyphs: 40 a row (640 dots), 12 rows: symbols, digits / letters, kana, greek, then kanji
const rows = [0, 40, 160, 200, 240, 280, 1024, 1064, 1104, 1144, 2048, 3000];
const code = [];
const b = (...x) => code.push(...x);
b(0x31, 0x00, 0x10);           // LD SP,1000h
b(0x3E, 0x80, 0xD3, 0xE8);     // E8h = 80h: G-RAM window C000h-
b(0x3E, 0x01, 0xD3, 0xF7);     // F7h = 1: blue plane
b(0x3E, 0x07, 0xD3, 0xF6);     // F6h = 7: show the planes
b(0x3E, 0x01, 0xD3, 0xBA);     // BAh = 1: the kanji ROM
rows.forEach((first, r) => {
  for (let c = 0; c < 40; c++) {
    const g = first + c, a = g * 16, dst = 0xC000 + r * 16 * 80 + c * 2;
    b(0x3E, a & 0xff, 0xD3, 0xB8, 0x3E, a >> 8, 0xD3, 0xB9);       // the glyph's address
    b(0x21, dst & 0xff, dst >> 8, 0x11, 79, 0, 0x06, 16);          // LD HL,dst ; LD DE,79 ; LD B,16
    b(0xDB, 0xBA, 0x77, 0x23, 0xDB, 0xBB, 0x77, 0x19, 0x10, 0xF6);  // IN A,(BAh) ; LD (HL),A ; INC HL ; IN A,(BBh) ; LD (HL),A ; ADD HL,DE ; DJNZ
  }
});
b(0x76);                       // HALT
const mem = new Uint8Array(0x10000); mem.set(code, 0x1000);
if (code.length > 0xB000) throw new Error('too long');
mz.loadSnapshot(mem, 0x1000);
mz.run(4e6 * 2);
const rev = v => { let o = 0; for (let k = 0; k < 8; k++) if (v & (1 << k)) o |= 0x80 >> k; return o; };
let bad = 0;
rows.forEach((first, r) => { for (let c = 0; c < 40; c++) for (let y = 0; y < 16; y++) for (let h = 0; h < 2; h++) {
  const got = mz.gram[0][(r * 16 + y) * 80 + c * 2 + h], want = rev(kan[(first + c) * 32 + y * 2 + h]);
  if (got !== want) bad++;
} });
const ok1 = bad === 0;
console.log((ok1 ? 'ok  ' : 'NG  ') + 'kanji ROM through BAh / BBh into G-RAM: ' + rows.length * 40 + ' glyphs, ' + bad + ' bytes wrong');
// the dictionary through B8h / B9h (not reversed, +1 after B9h)
mz.outp(0xBA, 0); mz.outp(0xB8, 0); mz.outp(0xB9, 0);
let dbad = 0; for (let i = 0; i < 8192; i++) { if (mz.inp(0xB8) !== dic[i * 2]) dbad++; if (mz.inp(0xB9) !== dic[i * 2 + 1]) dbad++; }
console.log((dbad ? 'NG  ' : 'ok  ') + 'dictionary through B8h / B9h: 16384 bytes, ' + dbad + ' wrong');
// the picture
const px = new Uint32Array(640 * 400);
mz.render400(px, { f16: null, rom: new Uint8Array(2048) }, 'color');
try {
  const { execFileSync } = require('child_process');
  fs.writeFileSync('/tmp/kanji_rom.raw', Buffer.from(px.buffer));
  execFileSync('python3', ['-I', '-c', "from PIL import Image;d=open('/tmp/kanji_rom.raw','rb').read();Image.frombytes('RGBA',(640,400),d).crop((0,0,640,400)).save('/tmp/kanji_rom.png')"]);
  console.log('saved /tmp/kanji_rom.png');
} catch (e) { console.log('(no picture: ' + e.message.split('\n')[0] + ')'); }
console.log(ok1 && !dbad ? 'KANJI ROM OK' : 'KANJI ROM NG');
process.exit(ok1 && !dbad ? 0 : 1);
