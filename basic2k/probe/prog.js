// prog.js -- type a program into MZ-1Z001 (and 2K BASIC with --both), RUN it, show the screen
//   node basic2k/probe/prog.js [--both] [--secs S] 'line' ...      (lines with numbers; RUN is typed after)
'use strict';
const path = require('path'), R = path.join(__dirname, '..', '..');
const a = process.argv.slice(2); let both = false, secs = 3; const L = [];
for (let i = 0; i < a.length; i++) { if (a[i] === '--both') both = true; else if (a[i] === '--secs') secs = +a[++i]; else L.push(a[i]); }
const res = [];
for (const f of both ? ['h.js', 'h2k.js'] : ['h.js']) {
  const h = require(R + '/basic2k/probe/' + f).boot();
  h.type('NEW\r'); h.sec(0.3); h.type('PRINT CHR$(6);\r'); h.sec(0.5); for (const l of L) { h.type(l + '\r'); h.sec(0.3); }
  h.type('RUN\r'); h.sec(secs); res.push(h.scr().split('\n'));
}
for (let r = 0; r < 25; r++) { const x = res[0][r] || '', y = res[1] ? res[1][r] || '' : ''; console.log(String(r).padStart(2) + (res[1] && x !== y ? '*' : ' ') + x.padEnd(41) + (res[1] ? '| ' + y : '')); }
