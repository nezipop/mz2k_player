// prof.js -- where 2K BASIC spends its time running a program: PC samples counted by the label before them
//   node basic2k/probe/prof.js [--secs S] 'line' ...
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..'), cp = require('child_process');
cp.execSync((process.env.Z80AS || '/home/claude/asmtest/z80as') + ' -l -o/tmp/prof.bin 2kbasic.asm', { cwd: R + '/basic2k/src', stdio: 'ignore' });
const labs = fs.readFileSync('/tmp/prof.lst', 'latin1').split('\n').map(l => l.split(/\s+/)).filter(x => x[1] === 'EQU' && /^0[0-9A-F]{4}H$/.test(x[2])).map(x => [parseInt(x[2], 16), x[0]]).filter(x => x[0] < 0x4D00).sort((a, b) => a[0] - b[0]);
const name = pc => { let lo = 0, hi = labs.length - 1, r = '?'; while (lo <= hi) { const m = (lo + hi) >> 1; if (labs[m][0] <= pc) { r = labs[m][1]; lo = m + 1; } else hi = m - 1; } return pc >= 0x545C ? '(program/ML)' : r; };
const a = process.argv.slice(2); let secs = 3; const L = [];
for (let i = 0; i < a.length; i++) { if (a[i] === '--secs') secs = +a[++i]; else L.push(a[i]); }
const h = require(R + '/basic2k/probe/h2k.js').boot(); h.type('NEW\r'); h.sec(0.3);
for (const l of L) { h.type(l + '\r'); h.sec(0.3 + l.length / 40); }
h.type('RUN\r'); h.sec(0.05);
const cnt = {}, c = h.mz.cpu; let n = 0; const end = c.t + secs * 4e6;
while (c.t < end) { const t0 = c.t; h.mz.run(1); const nm = name(c.pc); cnt[nm] = (cnt[nm] || 0) + (c.t - t0); n += c.t - t0; }
Object.entries(cnt).sort((x, y) => y[1] - x[1]).slice(0, 30).forEach(([k, v]) => console.log((100 * v / n).toFixed(1).padStart(5) + '% ' + k));
