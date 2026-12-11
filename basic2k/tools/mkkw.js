// mkkw.js -- 2K BASIC's keyword tables (src/kw.inc), from the codes found in basic2k/NOTES.md
//   TOKTAB: for typing in: longest names first; each entry = length, name, code (1 byte, or 80h + 1 byte)
//   STNAME / FNNAME: for LIST: a word per code (80h-BFh after 80h / single bytes 80h-FFh), 0 = no name
const { ST, ST2, STN2, FN } = require('./kwdata.js');
const all = [];
ST.forEach((n, i) => { if (n) all.push({ n, code: [0x80, 0x80 + i] }); });
for (const i in ST2) all.push({ n: ST2[i], code: [0x80, 0x80 + +i], color: 1 });
for (const c in FN) all.push({ n: FN[c], code: [+c] });
all.sort((a, b) => b.n.length - a.n.length || (a.n < b.n ? -1 : 1));
const db = s => Array.from(s, ch => '0' + ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0') + 'H').join(',');
const out = ['; kw.inc -- made by tools/mkkw.js (do not edit)', '; TOKTAB: length (with the code bytes: 1 = one code byte, 2 = 80h + byte in bit 7 of the length), name, code', 'TOKTAB:'];
for (const k of all) out.push((k.color ? '\tIF\tCOLOR\n' : '') + '\tDB\t' + (k.n.length | (k.code.length === 2 ? 0x80 : 0)) + ',' + db(k.n) + ',' + k.code[k.code.length - 1] + '\t; ' + k.n + (k.color ? '\n\tENDIF' : ''));
out.push('\tDB\t0');
const names = [];
out.push('STNAME:');
for (let i = 0; i < STN2; i++) {
  if (i === 64) out.push('\tIF\tCOLOR');
  if (ST[i]) { out.push('\tDW\tS_' + i.toString(16)); names.push(['S_' + i.toString(16), ST[i]]); }
  else if (ST2[i]) { out.push(i < 64 ? '\tIF\tCOLOR\n\tDW\tS_' + i.toString(16) + '\n\tELSE\n\tDW\t0\n\tENDIF' : '\tDW\tS_' + i.toString(16)); names.push(['S_' + i.toString(16), ST2[i], 1]); }
  else out.push('\tDW\t0');
}
out.push('\tENDIF');
out.push('FNNAME:'); for (let c = 0x80; c < 0x100; c++) { out.push('\tDW\t' + (FN[c] ? 'F_' + c.toString(16) : '0')); if (FN[c]) names.push(['F_' + c.toString(16), FN[c]]); }
out.push('; the names for LIST: bit 7 on the last character');
for (const [l, n, color] of names) { const b = Array.from(n, c => c.charCodeAt(0)); b[b.length - 1] |= 0x80; out.push((color ? '\tIF\tCOLOR\n' : '') + l + ':\tDB\t' + b.map(v => '0' + v.toString(16).toUpperCase() + 'H').join(',') + (color ? '\n\tENDIF' : '')); }
require('fs').writeFileSync(__dirname + '/../src/kw.inc', out.join('\n') + '\n');
console.log('src/kw.inc: ' + all.length + ' keywords');
