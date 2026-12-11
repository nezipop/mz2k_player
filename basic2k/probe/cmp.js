// cmp.js -- type the same lines into MZ-1Z001 (rom/BASIC.mzt) and 2K BASIC, show both screens (and where they differ)
//   node basic2k/probe/cmp.js [--wait S] [--gram] 'line' 'line' ...   (a line '@S' waits S seconds)
'use strict';
const path = require('path'), R = path.join(__dirname, '..', '..');
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js');
const a = process.argv.slice(2); let wait = 0.5, gram = false; const lines = [];
for (let i = 0; i < a.length; i++) { if (a[i] === '--wait') wait = +a[++i]; else if (a[i] === '--gram') gram = true; else lines.push(a[i]); }
const out = []; const gh = h => require('crypto').createHash('md5').update(Buffer.concat(h.mz.gram.map(Buffer.from))).digest('hex');
for (const h of [real.boot(), ours.boot()]) {
  h.type('NEW\r'); h.sec(0.3); h.type('PRINT CHR$(6);\r'); h.sec(0.5);
  for (const l of lines) { if (/^@[\d.]+$/.test(l)) h.sec(+l.slice(1)); else { h.type(l + '\r'); h.sec(wait); } }
  out.push({ s: h.scr().split('\n'), g: gram ? gh(h) : '', mz: h.mz });
}
const [A, B] = out; let same = true;
for (let r = 0; r < 25; r++) { const x = A.s[r] || '', y = B.s[r] || ''; if (x !== y) same = false; console.log((x === y ? '  ' : '* ') + x.padEnd(42).slice(0, 42) + '| ' + y); }
if (gram) { console.log('GRAM', A.g === B.g ? 'same' : 'DIFFERENT', A.g, B.g); if (A.g !== B.g) same = false; }
console.log(same ? 'SAME' : 'DIFFERENT');
module.exports = out;
