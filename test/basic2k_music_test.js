// basic2k_music_test.js -- 2K BASIC's MUSIC, TEMPO and the monitor's BELL / MELDY / SOUT against MZ-1Z001 (rom/BASIC.mzt,
//   not shipped): the same number of speaker toggles for each note, the half waves within 0.1 %, BREAK stops MUSIC
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASIC.mzt')) { console.log('skipped'); process.exit(0); }
const real = require(R + '/basic2k/probe/h.js'), ours = require(R + '/basic2k/probe/h2k.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
const notes = (h, c, secs) => {
  const log = []; const o = h.mz.outp.bind(h.mz);
  h.mz.outp = (p, v) => { if (p === 0xE3 && (v === 4 || v === 5)) log.push([h.mz.cpu.t, v]); o(p, v); };
  h.type(c + '\r'); h.sec(secs || 3); h.mz.outp = o;
  const out = []; let cur = null;
  for (let i = 1; i < log.length; i++) {
    const d = log[i][0] - log[i - 1][0];
    if (cur && Math.abs(d - cur.half) <= Math.max(40, cur.half * 0.05)) { cur.n++; cur.sum += d; }
    else { if (cur) out.push(cur); cur = { half: d, n: 1, sum: d, on: log[i - 1][1] === 5 }; }
  }
  if (cur) out.push(cur);
  return out.filter(x => x.n > 2).map(x => ({ n: x.n, half: x.sum / x.n, on: x.on }));
};
const L = ['MUSIC "C0"', 'MUSIC "C1D"', 'MUSIC "E"', 'MUSIC "C0R0D0"', 'MUSIC "-C0-#D0-B0"', 'MUSIC "+C0+#F0+B0"', 'MUSIC "#E0#B0"',
  'MUSIC "+#B0-#B0"', 'MUSIC "++C0-+D0+-E0"', 'TEMPO 7:MUSIC "C0","D0"', 'TEMPO 1:MUSIC "A0"', 'TEMPO 4:MUSIC "C X 2"', 'MUSIC "C0*D0"',
  'MUSIC "G3A4B6"', 'USR($F14)', 'A$="C0D0"+CHR$(13):USR($F3F,A$)', 'A$="F0*":USR($F3F,A$)'];
const r = real.boot(), o = ours.boot();
for (const c of L) {
  const a = notes(r, c), b = notes(o, c);
  const same = a.length === b.length && a.every((x, i) => x.n === b[i].n && x.on === b[i].on && Math.abs(x.half - b[i].half) / x.half < 0.001);
  ok(c, same && a.length > 0, a.map(x => x.n + 'x' + x.half.toFixed(1)).join(' ') + (same ? '' : ' / ' + b.map(x => x.n + 'x' + x.half.toFixed(1)).join(' ')));
}
// BREAK held when a note starts: "*Break in 10"
const brk = h => {
  h.type('NEW\r'); h.sec(0.3); h.type('10 MUSIC "C7C7C7C7":PRINT "AFTER"\r'); h.sec(0.5); h.type('RUN\r'); h.sec(0.5);
  h.mz.key(3, 0x80, 1); h.sec(2.5); h.mz.key(3, 0x80, 0); h.sec(1);
  return h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.').slice(-2).join(' | ');
};
const x = brk(real.boot()), y = brk(ours.boot());
ok('BREAK stops MUSIC', x === y, x === y ? x : x + ' / ' + y);
console.log(bad ? bad + ' FAILED' : 'BASIC2K MUSIC OK');
process.exit(bad ? 1 : 0);
