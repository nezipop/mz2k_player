// mkkeytab.js -- the key -> character tables for 2K BASIC (src/keytab.inc), from the player's own key map
//   (web/js/keymap.js: what each MZ key types, with and without SHIFT).  12 rows x 8 bits, unshifted then shifted.
//   Control codes (as the manual's PRINT CHR$ list): 01 down 02 up 03 right 04 left 05 HOME 06 CLR 07 DEL 08 INST,
//   0D CR, 20 SPACE.  F1-F10 10h-19h, 00 1Ah, TAB 1Bh, GRPH 09, SFT LOCK 0A, kana 0C (as GET gives them); SHIFT+GRPH 0Eh (2K BASIC's own: the control-picture mode, kpic.asm); SHIFT, BREAK 00.
const K = require('../../web/js/keymap.js');
const T = [new Array(96).fill(0), new Array(96).fill(0)];
for (const ch in K.CHAR) { const [r, b, sh] = K.CHAR[ch]; T[sh ? 1 : 0][r * 8 + b] = ch.charCodeAt(0); }
const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
for (let i = 0; i < 26; i++) { const n = i + 1, r = 4 + (n >> 3), b = n & 7; T[0][r * 8 + b] = L.charCodeAt(i); T[1][r * 8 + b] = L.toLowerCase().charCodeAt(i); }
const set = (r, b, u, s) => { T[0][r * 8 + b] = u; T[1][r * 8 + b] = s === undefined ? u : s; };
set(3, 1, 0x20); set(3, 2, 0x0D); set(3, 3, 0x02); set(3, 4, 0x01); set(3, 5, 0x04); set(3, 6, 0x03);
set(10, 2, 0x05, 0x06); set(10, 3, 0x07, 0x08);
for (let i = 0; i < 10; i++) set(i >> 3, i & 7, 0x10 + i);                     // F1-F10: 10h-19h (as GET gives them)
set(1, 4, 0x1A); set(3, 0, 0x1B); set(11, 0, 0x09, 0x0E); set(11, 1, 0x0A, 0); set(11, 3, 0x0C, 0);   // 00, TAB, GRPH, SFT LOCK, kana
T[1][4 * 8 + 0] = 0x84; T[1][7 * 8 + 5] = 0x82;                                // SHIFT + / and ?: graphic characters
for (let d = 0; d < 8; d++) set(2, d, 0x30 + d); set(1, 2, 0x38); set(1, 3, 0x39); set(1, 5, 0x2E); set(1, 6, 0x2B); set(1, 7, 0x2D);
const out = ['; keytab.inc -- made by tools/mkkeytab.js (do not edit)'];
for (const [name, t] of [['KEYTAB', T[0]], ['KEYTABS', T[1]]]) {
  out.push(name + ':');
  for (let r = 0; r < 12; r++) out.push('\tDB\t' + t.slice(r * 8, r * 8 + 8).map(v => '0' + v.toString(16).toUpperCase().padStart(2, '0') + 'H').join(',') + '\t; row ' + r);
}
require('fs').writeFileSync(__dirname + '/../src/keytab.inc', out.join('\n') + '\n');
console.log('src/keytab.inc written');
