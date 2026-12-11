// basic_trace.js -- which parts of the BASIC / monitor (0000h-545Bh) does machine code call or touch?
//   For the compatible BASIC (2K BASIC, 2026-12-01): runs a BASIC (+ machine code) program on a BASIC in the player and
//   records, while the CPU is in machine code (PC >= LOW_END, the program's own code):
//     - every CALL / JP / JR / RST / JP (HL) etc. into 0000h-545Bh (not the RETs back after USR), with who called
//     - every data read / write into 0000h-545Bh (the BASIC's / monitor's work areas)
//   node tools/basic_trace.js [--basic rom/BASIC.mzt] [--secs 120] [--keys "SPACE@20,SPACE@40"] prog.mzt [more.mzt ...]
//   The tapes are put after the BASIC's in one tape; the tool types LOAD, waits, types RUN, then presses the keys given
//   (name@second, MZ key names as on the screen keyboard).  Output: a table to stdout, and --json FILE for the details.
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const { MZ } = require(R + '/web/js/mz.js'); require(R + '/web/js/keymap.js'); const KEYS = globalThis.MZKEYS;
const args = process.argv.slice(2), opt = { basic: 'rom/BASIC.mzt', secs: 120, keys: '', low: '545C', json: '' }, files = [];
for (let i = 0; i < args.length; i++) { const a = args[i]; if (a.startsWith('--')) opt[a.slice(2)] = args[++i]; else files.push(a); }
const LOW_END = parseInt(opt.low, 16);
const mz = new MZ({ seed: 1 });
mz.tape.load(Buffer.concat([fs.readFileSync(path.resolve(R, opt.basic)), ...files.map(f => fs.readFileSync(f))]));
const sec = s => mz.run(4e6 * s);
const scr = () => { const w = mz.e8 & 0x20 ? 80 : 40; let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < w; c++) { const ch = mz.txt[r * w + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } t += l.trimEnd() + '\n'; } return t; };
const nameRB = {}; KEYS.NAMES.forEach((r, row) => r.forEach((n, bit) => { if (n && !(n in nameRB)) nameRB[n] = [row, bit]; }));
const tap = n => { const k = n.length === 1 && /[A-Z]/.test(n) ? nameRB[n] : nameRB[n] || KEYS.CHAR[n]; mz.key(k[0], 1 << k[1], 1); sec(0.06); mz.key(k[0], 1 << k[1], 0); sec(0.06); };
const type = s => { for (const ch of s) tap(ch === '\r' ? 'CR' : ch === ' ' ? 'SPACE' : ch); };
// ---- the recording ----
const c = mz.cpu, calls = new Map(), reads = new Map(), writes = new Map();
let inML = false, instrPc = 0;
const rb0 = c.rb.bind(c), wb0 = c.wb.bind(c);
c.rb = a => { a &= 0xffff; if (inML && a < LOW_END) { const k = a; const e = reads.get(k) || { n: 0, from: new Set() }; e.n++; e.from.add(instrPc); reads.set(k, e); } return rb0(a); };
c.wb = (a, v) => { a &= 0xffff; if (inML && a < LOW_END) { const e = writes.get(a) || { n: 0, from: new Set() }; e.n++; e.from.add(instrPc); writes.set(a, e); } return wb0(a, v); };
const isRet = (pc) => { const o = mz.ram[pc]; return o === 0xC9 || (o & 0xC7) === 0xC0 || (o === 0xED && (mz.ram[(pc + 1) & 0xffff] & 0xC7) === 0x45); };
const step0 = c.step.bind(c);
c.step = () => {
  instrPc = c.pc; inML = !mz.iplMode && c.pc >= LOW_END;
  const ret = inML && isRet(c.pc);
  const r = step0();
  if (inML && !ret && c.pc < LOW_END) { const e = calls.get(c.pc) || { n: 0, from: new Set() }; e.n++; e.from.add(instrPc); calls.set(c.pc, e); }
  return r;
};
// ---- run: LOAD, RUN, keys ----
for (let i = 0; i < 300 && !/Ready/.test(scr()); i++) sec(0.1);
type('LOAD\r');
for (let i = 0; i < 3000; i++) { sec(0.1); const L = scr().split('\n').filter(l => l.trim()); if (/LOADING/.test(L[L.length - 2] || '') && /^Ready/.test(L[L.length - 1])) break; }
sec(1); type('RUN\r');
const keys = opt.keys ? opt.keys.split(',').map(s => { const [k, t] = s.split('@'); return { k, t: +t }; }).sort((a, b) => a.t - b.t) : [];
let t = 0;
for (const k of keys) { if (k.t > t) { sec(k.t - t); t = k.t; } tap(k.k); }
if (+opt.secs > t) sec(+opt.secs - t);
// ---- report ----
const h4 = v => v.toString(16).toUpperCase().padStart(4, '0');
const fromList = s => [...s].slice(0, 6).map(h4).join(' ') + (s.size > 6 ? ' …' : '');
console.log('program:', files.map(f => path.basename(f)).join(' + '), ' BASIC:', opt.basic, ' ' + opt.secs + ' s');
console.log('screen (last lines):\n  ' + scr().split('\n').filter(l => l.trim()).slice(-4).join('\n  '));
console.log('\ncalls into 0000h-' + h4(LOW_END - 1) + 'h from machine code: ' + calls.size);
for (const [a, e] of [...calls].sort((x, y) => x[0] - y[0])) console.log('  ' + h4(a) + '  x' + e.n + '  from ' + fromList(e.from));
const ranges = m => { const ks = [...m.keys()].sort((x, y) => x - y), out = []; for (const k of ks) { const l = out[out.length - 1]; if (l && k <= l[1] + 1) { l[1] = k; l[2] += m.get(k).n; for (const f of m.get(k).from) l[3].add(f); } else out.push([k, k, m.get(k).n, new Set(m.get(k).from)]); } return out; };
console.log('\ndata reads from machine code:');
for (const [a, b, n, f] of ranges(reads)) console.log('  ' + h4(a) + (b > a ? '-' + h4(b) : '     ') + '  x' + n + '  from ' + fromList(f));
console.log('\ndata writes from machine code:');
for (const [a, b, n, f] of ranges(writes)) console.log('  ' + h4(a) + (b > a ? '-' + h4(b) : '     ') + '  x' + n + '  from ' + fromList(f));
if (opt.json) fs.writeFileSync(opt.json, JSON.stringify({ files, basic: opt.basic, calls: [...calls].map(([a, e]) => [a, e.n, [...e.from]]), reads: [...reads].map(([a, e]) => [a, e.n, [...e.from]]), writes: [...writes].map(([a, e]) => [a, e.n, [...e.from]]) }));
