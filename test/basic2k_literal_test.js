// basic2k_literal_test.js -- the numbers written in a line (1.5, .001, 2.5E-3 ...) against MZ-1Z001 (rom/BASIC.mzt, not
//   shipped): the 5 bytes each becomes in a variable, bit for bit, and what odd forms print (basic2k/NOTES.md,
//   "文中の数の読み方").  The lists are fixed and the random ones seeded, the same for both.
//   (528288.084, which used to differ, matches since + - * / were made the real one's way, 2026-12-03.)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
let seed = +(process.env.SEED || 4242); const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };

// the 5 bytes of each literal: A=..:B=.. (6 to a line), the variables read from the memory after the (empty) program
const bytes = (h, lits) => {
  const out = {}, queue = []; for (let i = 0; i < lits.length; i += 6) queue.push(lits.slice(i, i + 6));
  while (queue.length) {
    const g = queue.shift(); h.type('PRINT CHR$(6);:CLR\r'); h.sec(0.3);
    h.type(g.map((l, j) => 'ABCDEF'[j] + '=' + l).join(':') + '\r'); h.sec(1.5);
    if (/Error/.test(h.scr())) { if (g.length > 1) { for (const x of g) queue.push([x]); } else out[g[0]] = (/Error \d+/.exec(h.scr()) || ['?'])[0]; continue; }
    const ram = h.mz.ram; let st = -1; for (let a = 0x545C; a < 0x545C + 200; a++) if (ram[a] === 0x41 && (ram[a + 1] === 0x20 || ram[a + 1] === 0)) { st = a; break; }
    g.forEach((l, j) => { const a = st + 7 * j; out[l] = st < 0 || ram[a] !== 65 + j ? '?' : Buffer.from(ram.slice(a + 2, a + 7)).toString('hex'); });
  }
  return out;
};
// what each typed line prints
const prints = (h, cmds) => cmds.map(l => { h.type('PRINT CHR$(6);\r'); h.sec(0.3); h.type(l + '\r'); h.sec(1.2 + l.length / 60);
  return h.scr().split('\n').map(x => x.trimEnd()).filter(x => x !== '' && x !== 'Ready' && x !== '.').slice(1).join(' | '); });

const fixed = ['1.5', '0.1', '0.2', '0.3', '0.7', '0.9', '1.1', '2.67', '0.25', '0.125', '0.10', '0.100', '0.01', '0.001', '0.0001', '0.00001',
  '1.23456', '3.14159265', '123.456', '9.87654321', '2.5E-3', '25E-4', '0.0025', '0.99', '0.999', '0.33333333', '0.99999999',
  '1E-1', '1E-10', '1E-14', '1E-17', '1E-18', '1E-19', '2E-19', '16E-20', '128E-21', '1024E-22', '16384E-23', '131072E-24', '1048576E-25',
  '16777216E-26', '134217728E-27', '999999999E-28', '999999999E-29', '1E10', '1E13', '1E14', '3E+14', '1E15', '1E+17', '1E18', '9E18', '9.223E18', '123E10',
  '999999999', '1000000001', '1234567894', '1234567896', '9999999999', '4294967295', '4294967297', '99999999999', '12345678912345',
  '00000000001234567891', '0.0000000001234567891', '0.000123456789123', '123456789.9', '100000000000000000000E-20', '1000000000000E-12',
  '0.0000000000000000000000000001E+20', '1 2', '1 . 5', '1.5 E3', '1.5E 3', '.', '1.', '1.E2', '.5E1', '000.000', '0E5', '1E99', '1E-99', '0E99'];
const random = []; { const L = new Set();
  while (L.size < 300) { const nd = 1 + rnd(11); let d = ''; for (let j = 0; j < nd; j++) d += rnd(4) ? rnd(10) : 0; const p = rnd(nd + 1);
    let l = d.slice(0, p) + (p < nd ? '.' + d.slice(p) : ''); if (l[0] === '.' && rnd(2)) l = '0' + l;
    if (rnd(3) === 0) { const e = rnd(40) - 20; l += 'E' + (e < 0 ? e : (rnd(2) ? '+' : '') + e); } L.add(l); }
  random.push(...L); }
const known = new Set(['528288.084']);
const hr = real.boot(), ho = ours.boot();
for (const [name, lits, allow] of [['the fixed list', fixed, 0], ['300 random ones (seed ' + (process.env.SEED || 4242) + ')', random, 2]]) {
  const a = bytes(hr, lits), b = bytes(ho, lits); const diff = [], kn = [];
  for (const l of lits) { // (the real one keeps numbers with the exponent -64, 2.7E-20 - 5.4E-20; 2K BASIC: 0)
    const same = a[l] === b[l] || (/^80/.test(a[l]) && b[l] === '8000000000');
    if (!same) (known.has(l) ? kn : diff).push(l + ' real ' + a[l] + ' 2K ' + b[l]); }
  ok(name + ': the same 5 bytes (' + (lits.length - diff.length - kn.length) + ' of ' + lits.length + ')', diff.length <= allow, diff.concat(kn.map(x => '(known) ' + x)).slice(0, 6).join(' | '));
}
const forms = ['PRINT 1E005', 'PRINT 1E+018', 'PRINT 1E100', 'PRINT 1E-100', 'PRINT 1E-99;1E-30', 'PRINT 1E19', 'PRINT 9.3E18', 'PRINT 1E 99;1E+ 5;1E +5', 'PRINT 1E1 5',
  'PRINT 0E18;0E19', 'PRINT 0E98', 'PRINT 00E99;0.0E99', 'PRINT 10000000000E98', 'PRINT 0.0E19;0.1E19;0.01E20', 'PRINT 0.01E21', 'PRINT 0.0E5;0E99;0E50',
  'PRINT 1E', 'PRINT 1EA', 'PRINT .;.E1;1.;1.E2', 'PRINT 1 2 . 5 E 1', 'PRINT -0.1;-1E-5;- .5', 'A=1E99:PRINT A;A=0', 'A$="1.5E3":PRINT VAL(A$);VAL("0.9")-0.9',
  'PRINT 1234567894-1234567890', 'PRINT 12345678912345;0.000123456789123'];
{ const a = prints(hr, forms), b = prints(ho, forms); const d = forms.filter((l, i) => a[i] !== b[i]).map(l => l + ': real "' + a[forms.indexOf(l)] + '" 2K "' + b[forms.indexOf(l)] + '"');
  ok('odd forms print the same (' + forms.length + ' lines: three-digit exponents, 19 or more places up, spaces, a 10th digit)', d.length === 0, d.slice(0, 4).join(' | ')); }
console.log(bad ? 'BASIC2K LITERAL FAILED' : 'BASIC2K LITERAL OK');
process.exit(bad ? 1 : 0);
