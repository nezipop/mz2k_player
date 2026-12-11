// steps.js -- MZ-1Z001 only: type each line, show the screen (rows that are not empty, with numbers) and the cursor after each
//   node basic2k/probe/steps.js [--ours] 'line' ...
'use strict';
const path = require('path'), R = path.join(__dirname, '..', '..');
const a = process.argv.slice(2), ours = a.includes('--ours');
const h = require(R + '/basic2k/probe/' + (ours ? 'h2k.js' : 'h.js')).boot();
h.type('NEW\r'); h.sec(0.3);
for (const l of a.filter(x => x !== '--ours')) {
  if (/^@[\d.]+$/.test(l)) { h.sec(+l.slice(1)); continue; }
  h.type(l + '\r'); h.sec(0.6);
  console.log('>>> ' + l + '   [cursor ' + h.mz.ram[0x11d1] + ',' + h.mz.ram[0x11d2] + ']');
  h.scr().split('\n').forEach((x, i) => { if (x.trim()) console.log(String(i).padStart(2) + '|' + x); });
}
