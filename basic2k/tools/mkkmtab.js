// mkkmtab.js -- the カナ / GRPH key tables for 2K BASIC (src/kmtab_*.inc), from tools/kmodes.json: what MZ-1Z001 types for
//   each key in カナ and GRPH, with and without SHIFT (seen from outside: every key typed on the real BASIC in the player).
//   Each table: rows 4-9 and row 10 bit 0 (49 bytes, row x 8 + bit from row 4); 00h = the key types nothing (every key of these rows was typed, so none is left "as normal")
const fs = require('fs'), d = require('./kmodes.json').modes;
for (const [md, file, label] of [['カナ', 'kn', 'KTKANA'], ['カナS', 'ks', 'KTKANS'], ['GRPH', 'gn', 'KTGRPH'], ['GRPHS', 'gs', 'KTGRPS']]) {
  const t = new Array(49).fill(0);
  for (const [row, bit, , v] of d[md]) { const i = (row - 4) * 8 + bit; if (i < 49) t[i] = v === null ? 0 : v; }
  const out = ['; kmtab_' + file + '.inc -- made by tools/mkkmtab.js (do not edit): ' + md, label + ':'];
  for (let i = 0; i < 49; i += 8) out.push('\tDB\t' + t.slice(i, i + 8).map(v => '0' + v.toString(16).toUpperCase().padStart(2, '0') + 'H').join(','));
  fs.writeFileSync(__dirname + '/../src/kmtab_' + file + '.inc', out.join('\n') + '\n');
}
console.log('src/kmtab_{kn,ks,gn,gs}.inc written');
