// benchc.js -- how long a program runs on MZ-1Z002 and on 2K COLOR BASIC (seconds of MZ time from RUN to Ready)
//   node basic2k/probe/benchc.js 'line' 'line' ...   (several programs: separate them with '--')
'use strict';
const path = require('path'), R = path.join(__dirname, '..', '..');
const progs = [[]]; for (const a of process.argv.slice(2)) { if (a === '--') progs.push([]); else progs[progs.length - 1].push(a); }
const hc = require(R + '/basic2k/probe/hc.js');
const run = (f, L) => {
  const h = hc.bootC(f === 'h.js' ? 'real' : 'ours'); h.type('NEW\r'); h.sec(0.3);
  for (const l of L.concat(['65000 PRINT "[END]"'])) { h.type(l + '\r'); h.sec(0.3 + l.length / 40); }
  h.type('RUN\r'); h.sec(0.05); const t0 = h.mz.cpu.t;
  for (let i = 0; i < 6000; i++) { h.sec(0.02); const s = h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.'); if (/^Ready/.test(s[s.length - 1] || '') && /\[END\]|Error/.test(s.slice(-3).join())) break; }
  return (h.mz.cpu.t - t0) / 4e6;
};
for (const L of progs) { const a = run('h.js', L), b = run('h2k.js', L); console.log(a.toFixed(2) + 's  ' + b.toFixed(2) + 's  x' + (b / a).toFixed(2) + '  ' + L.join(' : ').slice(0, 70)); }
