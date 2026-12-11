// music.js -- MUSIC on MZ-1Z001 (or --ours): the speaker toggles (E3h 05h / 04h) -> half periods and lengths in T states
//   node basic2k/probe/music.js [--ours] 'TEMPO 4:MUSIC "C0"' ...
'use strict';
const path = require('path'), R = path.join(__dirname, '..', '..');
const a = process.argv.slice(2), h = require(R + '/basic2k/probe/' + (a.includes('--ours') ? 'h2k.js' : 'h.js')).boot();
const res = {};
for (const c of a.filter(x => x !== '--ours')) {
  const log = []; const o = h.mz.outp.bind(h.mz);
  h.mz.outp = (p, v) => { if (p === 0xE3 && (v === 4 || v === 5)) log.push([h.mz.cpu.t, v]); o(p, v); };
  h.type(c + '\r'); h.sec(+(process.env.W || 4)); h.mz.outp = o;
  // runs of toggles: a new note when the gap differs a lot
  const notes = []; let cur = null;
  for (let i = 1; i < log.length; i++) {
    const d = log[i][0] - log[i - 1][0];
    if (cur && Math.abs(d - cur.half) <= Math.max(40, cur.half * 0.05)) { cur.n++; cur.end = log[i][0]; cur.sum += d; }
    else { if (cur) notes.push(cur); cur = { start: log[i - 1][0], end: log[i][0], half: d, n: 1, sum: d, gap: notes.length ? log[i - 1][0] - notes[notes.length - 1].end : 0 }; }
  }
  if (cur) notes.push(cur);
  console.log(c + ': ' + notes.map(n => 'half ' + (n.sum / n.n).toFixed(1) + ' x' + n.n + ' len ' + (n.end - n.start) + (n.gap ? ' gap ' + n.gap : '')).join(' | '));
}
