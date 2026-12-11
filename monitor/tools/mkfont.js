// mkfont.js -- the player's own MZ-80K characters (2 KB, as a character ROM: 256 x 8 bytes, bit 7 at the left) ->
//   web/js/font80k.js.  The drawn characters come from monitor/font/font80k.txt; the plain geometric ones (lines at
//   each eighth, bands, box-drawing corners, triangles, checks, quarter blocks) are made below, at the places the
//   MZ-80K's display codes give them (programs build pictures from them, so where a line lies matters).
//   And the MZ-700's (4 KB: two sets of 256) -> web/js/font700.js: the MZ-80K's with what monitor/font/font700.txt
//   draws (two arrows in the first set; the second set's own characters), the second set otherwise the first's.
//   node monitor/tools/mkfont.js [--check]
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..', '..'), SRC = path.join(R, 'monitor', 'font', 'font80k.txt'), OUT = path.join(R, 'web', 'js', 'font80k.js');
const SRC700 = path.join(R, 'monitor', 'font', 'font700.txt'), OUT700 = path.join(R, 'web', 'js', 'font700.js');

const rowsOf = f => { const g = new Array(8).fill(0); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (f(x, y)) g[y] |= 0x80 >> x; return g; };
const hline = r => rowsOf((x, y) => y === r);
const vline = c => rowsOf((x, y) => x === c);
const hband = (a, b) => rowsOf((x, y) => y >= a && y <= b);
const vband = (a, b) => rowsOf((x, y) => x >= a && x <= b);
const or = (...gs) => gs[0].map((_, y) => gs.reduce((v, g) => v | g[y], 0));
// box drawing through the middle (row 4, column 4): which arms (up, down, left, right)
const box = (u, d, l, r) => rowsOf((x, y) => (x === 4 && ((u && y <= 4) || (d && y >= 4))) || (y === 4 && ((l && x <= 4) || (r && x >= 4))));
// a 3 x 3 block in each quarter (rows 1-3 / 5-7, columns 1-3 / 5-7): bit 0 upper left, 1 upper right, 2 lower left, 3 lower right
const quarters = m => rowsOf((x, y) => { const top = y >= 1 && y <= 3, bot = y >= 5, lef = x >= 1 && x <= 3, rig = x >= 5; return (m & 1 && top && lef) || (m & 2 && top && rig) || (m & 4 && bot && lef) || (m & 8 && bot && rig); });
const GEO = {
  0x1B: box(1, 1, 1, 1), 0x1C: box(1, 0, 0, 1), 0x1D: box(1, 0, 1, 0), 0x1E: box(1, 1, 0, 1), 0x1F: box(1, 0, 1, 1),
  0x5C: box(0, 1, 0, 1), 0x5D: box(0, 1, 1, 0), 0x5E: box(1, 1, 1, 0), 0x5F: box(0, 1, 1, 1),
  // thin lines at each eighth, and bands
  0x70: hline(0), 0x30: hline(1), 0x74: hline(2), 0x34: hline(3), 0x78: hline(4), 0x38: hline(5), 0x7C: hline(6), 0x3C: hline(7),
  0x71: vline(0), 0x31: vline(1), 0x75: vline(2), 0x35: vline(3), 0x79: vline(4), 0x39: vline(5), 0x7D: vline(6), 0x3D: vline(7),
  0x36: hband(0, 1), 0x7A: hband(0, 3), 0x3A: hband(4, 7), 0x7E: hband(5, 7), 0x3E: hband(6, 7),
  0x37: vband(0, 1), 0x7B: vband(0, 3), 0x3B: vband(4, 7), 0x7F: vband(5, 7), 0x3F: vband(6, 7),
  // frame corners along the cell's edges
  0x32: or(vline(0), hline(7)), 0x33: or(vline(7), hline(7)), 0x72: or(vline(0), hline(0)), 0x73: or(vline(7), hline(0)),
  // triangles (half the cell), diagonals
  0x42: rowsOf((x, y) => x >= y), 0x56: rowsOf((x, y) => x + y <= 7), 0x4D: rowsOf((x, y) => x <= y), 0x4E: rowsOf((x, y) => x + y >= 7),
  0x76: rowsOf((x, y) => x + y === 7), 0x77: rowsOf((x, y) => x === y), 0x59: rowsOf((x, y) => x === y && y >= 1 && y <= 6), 0x6D: rowsOf((x, y) => x === y || x + y === 7),
  // full, quarters of the cell, checks
  0x43: rowsOf(() => true), 0x5B: rowsOf((x, y) => (x < 4) === (y < 4)), 0x6C: rowsOf((x, y) => (x < 4) !== (y < 4)),
  0x5A: rowsOf((x, y) => (x + y) % 2 === 0), 0xEF: rowsOf((x, y) => (x + y) % 2 === 1), 0x58: rowsOf((x, y) => x < 4 && (x + y) % 2 === 0),
};
for (let m = 0; m < 16; m++) GEO[0xF0 + m] = quarters(m);

// the characters drawn in a text file: { code: 8 bytes }.  Codes of 2 hex digits (or 3: 1XX, the MZ-700's second set)
function drawn(file) {
  const out = {}, name = path.basename(file), lines = fs.readFileSync(file, 'utf8').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const m = /^([0-9A-F]{2}|1[0-9A-F]{2}) /.exec(lines[i]); if (!m) continue;
    const code = parseInt(m[1], 16);
    if (out[code] || GEO[code]) throw new Error(name + ': ' + m[1] + ' twice');
    const g = [];
    for (let y = 0; y < 8; y++) {
      const row = lines[i + 1 + y] || '';
      if (!/^[.#]{8}$/.test(row)) throw new Error(name + ': ' + m[1] + ' row ' + y + ' is not 8 of . #');
      let b = 0; for (let x = 0; x < 8; x++) if (row[x] === '#') b |= 0x80 >> x;
      g.push(b);
    }
    out[code] = g;
  }
  return out;
}
function font80k() {
  const font = new Uint8Array(2048), have = new Set();
  for (const [c, g] of Object.entries(drawn(SRC))) { if (+c > 0xFF) throw new Error('font80k.txt: ' + (+c).toString(16) + ' is not a code'); font.set(g, +c * 8); have.add(+c); }
  for (const [c, g] of Object.entries(GEO)) { font.set(g, +c * 8); have.add(+c); }
  if (have.size !== 256) throw new Error('font80k: ' + (256 - have.size) + ' codes missing');
  return font;
}
// the MZ-700's: the codes of the second set that are not the first set's character at the same code (F0h: blank).
//   (」、゛。 at B1h B5h BCh BDh are the same characters in both sets)
const OWN2 = [...Array(0x1B).keys()].slice(1).concat([0x76, 0x77], [...Array(0x3E).keys()].map(i => 0x81 + i).filter(c => ![0x9D, 0xB1, 0xB5, 0xB8, 0xB9, 0xBC, 0xBD].includes(c)));
function font700() {
  const k = font80k(), font = new Uint8Array(4096), own = drawn(SRC700);
  font.set(k, 0);
  for (const c of [0x40, 0x80]) if (own[c]) font.set(own[c], c * 8);
  font.set(font.subarray(0, 2048), 2048); font.fill(0, 2048 + 0xF0 * 8, 2048 + 0xF1 * 8);   // the second set: the first's
  for (const [c, g] of Object.entries(own)) {
    if (+c < 0x100 ? ![0x40, 0x80].includes(+c) : !OWN2.includes(+c - 0x100)) throw new Error('font700.txt: ' + (+c).toString(16) + ' is the MZ-80K\'s character');
    font.set(g, +c * 8);
  }
  const missing = OWN2.filter(c => !own[0x100 + c]);
  if (missing.length) throw new Error('font700.txt: not drawn: ' + missing.map(c => (0x100 + c).toString(16)).join(' '));
  return font;
}
const js = (font, what, glob, src) => {
  const b64 = Buffer.from(font).toString('base64').replace(/.{1,120}/g, s => "    '" + s + "' +\n").replace(/ \+\n$/, '');
  return '// The player\'s own ' + what + ': used when no character ROM is loaded.  Drawn for\n' +
    '//   this player, MIT License.  Generated by monitor/tools/mkfont.js from ' + src + ' (work repository).\n' +
    '//   Simple shapes (lines, blocks) come out as compatibility fixes them; not copied from a character ROM.\n' +
    '(function (g) {\n  const s =\n' + b64 + ';\n' +
    '  g.' + glob + ' = { bytes: () => Uint8Array.from(atob(s), ch => ch.charCodeAt(0)) };\n' +
    "})(typeof window !== 'undefined' ? window : globalThis);\n";
};
function make700() { return js(font700(), 'MZ-700 characters (8 x 8, two sets of 256 display codes)', 'MZFONT700', 'monitor/font/font80k.txt and font700.txt'); }
function make() {
  const font = font80k();
  const b64 = Buffer.from(font).toString('base64').replace(/.{1,120}/g, s => "    '" + s + "' +\n").replace(/ \+\n$/, '');
  return '// The player\'s own MZ-80K characters (8 x 8, 256 display codes): used when no character ROM is loaded.  Drawn for\n' +
    '//   this player, MIT License.  Generated by monitor/tools/mkfont.js from monitor/font/font80k.txt (work repository).\n' +
    '//   Simple shapes (lines, blocks) come out as compatibility fixes them; not copied from a character ROM.\n' +
    '(function (g) {\n  const s =\n' + b64 + ';\n' +
    "  g.MZFONT80K = { bytes: () => Uint8Array.from(atob(s), ch => ch.charCodeAt(0)) };\n" +
    "})(typeof window !== 'undefined' ? window : globalThis);\n";
}
module.exports = { make, OUT, make700, OUT700, font700, OWN2 };
if (require.main === module) {
  let bad = 0;
  for (const [out, js, n] of [[OUT, make(), 2048], [OUT700, make700(), 4096]]) {
    const rel = path.relative(R, out);
    if (process.argv.includes('--check')) {
      if (!fs.existsSync(out) || fs.readFileSync(out, 'utf8') !== js) { console.error(rel + ' is not what monitor/font makes: run node monitor/tools/mkfont.js'); bad++; } else console.log(rel + ': up to date');
    } else { fs.writeFileSync(out, js); console.log(rel + ': ' + n + ' bytes'); }
  }
  process.exit(bad ? 1 : 0);
}
