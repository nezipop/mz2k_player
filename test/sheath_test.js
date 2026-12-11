// sheath_test.js -- SHEATH (S-OS 互換): an S-OS program from tape without S-OS.
//   node test/sheath_test.js [prog.mzt] [--png out.png]   (testsw/PAQLEE.MZT by default)
'use strict';
const fs = require('fs'), path = require('path');
const { MZ } = require('../web/js/mz.js');
const { png } = require('./run.js');
const file = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : path.join(__dirname, '..', 'testsw', 'PAQLEE.MZT');
if (!fs.existsSync(file)) { console.log('sheath: skipped (no ' + file + ')'); process.exit(0); }
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const mz = new MZ({ seed: 3 });
mz.tape.load(fs.readFileSync(file));
const f = mz.tape.files[0];
ok(MZ.isSOS(f), `isSOS(${f.name.trim()})`);
const sec = s => mz.run(4e6 * s);
const KM = {}; 'ABCDEFG'.split('').forEach((c, i) => KM[c] = [4, 1 << (i + 1)]); 'HIJKLMNO'.split('').forEach((c, i) => KM[c] = [5, 1 << i]);
'PQRSTUVW'.split('').forEach((c, i) => KM[c] = [6, 1 << i]); 'XYZ'.split('').forEach((c, i) => KM[c] = [7, 1 << i]);
'01234567'.split('').forEach((c, i) => KM[c] = [8, 1 << i]); KM['8'] = [9, 1]; KM['9'] = [9, 2]; KM[' '] = [3, 2]; KM['\r'] = [3, 4]; KM['~'] = [3, 0x80];
function press(ch, t) { const k = KM[ch]; mz.key(k[0], k[1], 1); sec(t || 0.08); mz.key(k[0], k[1], 0); sec(0.08); }
const type = s => { for (const ch of s) press(ch); };
function screen() { const w = mz.e8 & 0x20 ? 80 : 40; let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < w; c++) { const ch = mz.txt[r * w + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } t += l.trimEnd() + '\n'; } return t; }
mz.sosStart(f);
sec(2);
let s = screen();
ok(/SHOOT THE BOSS/.test(s) && /FROG/.test(s), 'title (SHOOT THE BOSS ...)');
press(' '); sec(4);
s = screen();
ok(/SCORE/.test(s) && /ST\.01/.test(s) && !/SHOOT THE BOSS/.test(s), 'SPACE: the game (SCORE, ST.01)');
// move left / right with the cursor keys and Z / X: the frog's column changes
const frogX = () => { const l = screen().split('\n'); for (let r = 24; r >= 15; r--) { const i = l[r].indexOf('@-@'); if (i >= 0) return i; } return -1; };
const x0 = frogX(); mz.key(3, 0x20, 1); sec(0.8); mz.key(3, 0x20, 0); sec(0.2); const x1 = frogX();
mz.key(7, 1, 1); sec(0.8); mz.key(7, 1, 0); sec(0.2); const x2 = frogX();
ok(x0 >= 0 && x1 < x0 && x2 > x1, `cursor ← then X moves the frog (${x0} -> ${x1} -> ${x2})`);
if (process.argv.includes('--png')) { const W = 640, H = 400, px = new Uint32Array(W * H); mz.render400(px, { f16: require('../web/js/font16.js').MZFONT16 || globalThis.MZFONT16 }, 'color'); png(process.argv[process.argv.indexOf('--png') + 1], W, H, px); }
// BREAK: the game quits to SHEATH's monitor; J8000 starts it again
mz.key(3, 0x80, 1); sec(0.5); mz.key(3, 0x80, 0); sec(1.5);
s = screen(); ok(/#\s*$/m.test(s.trimEnd().split('\n').pop()) || /\n#/.test(s), 'BREAK: the monitor "#"');
type('J8000\r'); sec(2);
ok(/SHOOT THE BOSS/.test(screen()), 'J8000: the title again');
// the monitor: L loads from the tape, ? lists the commands
mz.key(3, 0x80, 1); sec(0.5); mz.key(3, 0x80, 0); sec(1.5);
type('L\r'); sec(1); ok(/Loading PAQLEE/.test(screen()), 'L: Loading PAQLEE');
console.log(bad ? `SHEATH: ${bad} FAILED` : 'SHEATH OK');
if (bad) console.log(screen());
