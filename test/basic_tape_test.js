// basic_tape_test.js -- BASIC from tape, type a program, SAVE it to a blank tape, NEW, LOAD it back, RUN.
//   node test/basic_tape_test.js [--ipl]   (needs rom/BASIC.mzt; --ipl uses rom/IPL.ROM)
'use strict';
const fs = require('fs');
const { MZ } = require('../web/js/mz.js');
const R = __dirname + '/../rom/';
const mz = new MZ({ seed: 5, ipl: process.argv.includes('--ipl') ? fs.readFileSync(R + 'IPL.ROM') : null });
mz.tape.load(fs.readFileSync(R + 'BASIC.mzt'));
if (mz.iplRom) mz.key(4, 8, 1);
const KM = {};
'ABCDEFG'.split('').forEach((c, i) => KM[c] = [4, 1 << (i + 1)]); 'HIJKLMNO'.split('').forEach((c, i) => KM[c] = [5, 1 << i]);
'PQRSTUVW'.split('').forEach((c, i) => KM[c] = [6, 1 << i]); 'XYZ'.split('').forEach((c, i) => KM[c] = [7, 1 << i]);
'01234567'.split('').forEach((c, i) => KM[c] = [8, 1 << i]); KM['8'] = [9, 1]; KM['9'] = [9, 2]; KM[' '] = [3, 2]; KM['\r'] = [3, 4]; KM['-'] = [9, 16];
const sec = s => mz.run(4e6 * s);
function type(s) { for (const ch of s) { const k = KM[ch]; mz.key(k[0], k[1], 1); sec(0.05); mz.key(k[0], k[1], 0); sec(0.05); } }
function screen() { let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < 40; c++) { const ch = mz.txt[r * 40 + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } if (l.trim()) t += l.trimEnd() + '\n'; } return t; }
function waitFor(str, max) { for (let i = 0; i < max * 10; i++) { sec(0.1); const ls = screen().trimEnd().split('\n'); if (ls[ls.length - 1] === str) return true; } return false; }
sec(0.5); mz.key(4, 8, 0);
if (!waitFor('Ready', 200)) { console.log('BASIC did not start\n' + screen()); process.exit(1); }
console.log('BASIC started at', (mz.cpu.t / 4e6).toFixed(1), 's');
type('NEW\r10 PRINT 123\r20 PRINT 456-1\r');
mz.tape.blank();
const saves = []; mz.tape.onsave = m => saves.push(m);
const oe = mz.tape.endRecording.bind(mz.tape); mz.tape.endRecording = () => { const e = mz.tape.recEdges, h = {}; for (let i = 0; i + 2 < e.length; i++) { const d = e[i + 2] - e[i]; const k = (e[i + 1] ? 'H' : 'L') + Math.round(d / 10) * 10; h[k] = (h[k] || 0) + 1; } if (process.env.HIST) console.log(JSON.stringify(Object.entries(h).filter(x => x[1] > 50))); oe(); };
type('SAVE\r');
if (!waitFor('Ready', 300)) { console.log('SAVE did not finish\n' + screen()); process.exit(1); }
console.log('SAVE done at', (mz.cpu.t / 4e6).toFixed(1), 's; files decoded from the written signal:', saves.length, saves.map(m => m.length + ' bytes').join(' '));
if (!saves.length) process.exit(1);
fs.writeFileSync('/tmp/saved.mzt', saves[0]);
type('NEW\rLIST\r'); sec(0.5);
mz.tape.load(saves[0]);
type('LOAD\r');
if (!waitFor('Ready', 300)) { console.log('LOAD did not finish\n' + screen()); process.exit(1); }
type('RUN\r'); sec(1);
const s = screen(); console.log(s);
const ok = /\n 123\n 455\nReady/.test(s);
console.log(ok ? 'OK: SAVE -> LOAD -> RUN printed 123 and 455' : 'NOT OK');
process.exit(ok ? 0 : 1);
