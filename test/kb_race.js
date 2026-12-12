// kb_race.js -- the English keyboard: a symbol whose MZ SHIFT differs from the PC's (e.g. '_' = MZ SHIFT + 0, typed
//   with no MZ SHIFT down; ':' = the MZ ':' key without SHIFT, typed while the PC's SHIFT is down) changes SHIFT and the
//   key at once.  If that lands between BASIC's read of the SHIFT row and its read of the key's row, BASIC takes the
//   key with the wrong SHIFT.  This presses each one at many different moments and counts the wrong characters.
//   node test/kb_race.js [--atomic]   (--atomic: SHIFT and the key change together, as before 2026-11-30)
//   (2K BASIC, basic2k/out/2KBASIC.mzt; MZ_BASIC=rom/BASIC.mzt for MZ-1Z001)
'use strict';
const fs = require('fs');
const { MZ } = require('../web/js/mz.js');
const BASIC = require('path').resolve(__dirname, '..', process.env.MZ_BASIC || 'basic2k/out/2KBASIC.mzt');
if (!fs.existsSync(BASIC)) { console.log('no ' + BASIC + ' (node tools/ci_basic_out.js makes it)'); process.exit(1); }
const atomic = process.argv.includes('--atomic');
const GAP = 4e6 * 0.02;   // the player's gap between the SHIFT change and the key (ui.js SHIFT_LEAD)
const mz = new MZ({ seed: 5 });
mz.tape.load(fs.readFileSync(BASIC));
const run = t => mz.run(t), sec = s => run(4e6 * s);
const SHIFT = [11, 2];   // row 11 bit 2
function screen() { let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < 40; c++) { const ch = mz.txt[r * 40 + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } t += l.trimEnd() + '\n'; } return t; }
for (let i = 0; i < 300 && !/\nReady\n/.test(screen()); i++) sec(0.1);
if (!/\nReady\n/.test(screen())) { console.log('BASIC did not start'); process.exit(1); }
let seed = +(process.env.SEED || 12345); const rnd = n => { seed = (seed * 1103515245 + 12345) >>> 0; return seed % n; };
// one symbol: key = [row, bit], wantShift; pcShift = the MZ SHIFT is down before (the PC's SHIFT held)
function press(key, wantShift, pcShift) {
  if (pcShift) mz.key(SHIFT[0], 1 << SHIFT[1], 1);
  run(4e6 * 0.05 + rnd(80000));                 // a different moment each time
  if (atomic) { mz.key(SHIFT[0], 1 << SHIFT[1], wantShift); mz.key(key[0], 1 << key[1], 1); }
  else { mz.key(SHIFT[0], 1 << SHIFT[1], wantShift); run(GAP); mz.key(key[0], 1 << key[1], 1); }
  sec(0.06);
  if (atomic) { mz.key(key[0], 1 << key[1], 0); mz.key(SHIFT[0], 1 << SHIFT[1], pcShift); }
  else { mz.key(key[0], 1 << key[1], 0); run(GAP); mz.key(SHIFT[0], 1 << SHIFT[1], pcShift); }
  mz.key(SHIFT[0], 1 << SHIFT[1], 0);
  sec(0.06);
}
const CR = () => { mz.key(3, 4, 1); sec(0.06); mz.key(3, 4, 0); sec(0.3); };
const cases = [['_', [8, 0], true, false], [':', [9, 2], false, true]];   // '_' = SHIFT + 0; ':' = the ':' key (row 9 bit 2)
let bad = 0, total = 0;
for (const [ch, key, ws, pc] of cases) {
  for (let line = 0; line < 8; line++) {
    for (let i = 0; i < 30; i++) press(key, ws, pc);
    const rows = screen().split('\n'); let typed = '';
    for (let r = rows.length - 1; r >= 0; r--) if (rows[r].trim()) { typed = rows[r - 0]; break; }
    const n = (typed.match(new RegExp('\\' + ch, 'g')) || []).length;
    total += 30; bad += 30 - n;
    if (n !== 30) console.log(ch, 'line', line, JSON.stringify(typed));
    CR(); mz.txt.fill(0);
  }
}
console.log((atomic ? 'atomic: ' : 'SHIFT first: ') + bad + ' wrong of ' + total, bad ? 'KB RACE NOT OK' : 'KB RACE OK');
process.exit(bad && !atomic ? 1 : 0);
