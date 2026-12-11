// gdump.js -- run lines on MZ-1Z001 (and 2K BASIC with --both), print the set dots of plane 1 in a box (x0 y0 w h, in G-RAM dots)
//   node basic2k/probe/gdump.js [--both] --box x0,y0,w,h 'line' ...
'use strict';
const path = require('path'), R = path.join(__dirname, '..', '..');
const a = process.argv.slice(2); let both = false, box = [0, 0, 64, 16], plane = 0; const L = [];
for (let i = 0; i < a.length; i++) { if (a[i] === '--both') both = true; else if (a[i] === '--box') box = a[++i].split(',').map(Number); else if (a[i] === '--plane') plane = +a[++i]; else L.push(a[i]); }
const pics = [];
for (const f of both ? ['h.js', 'h2k.js'] : ['h.js']) {
  const h = require(R + '/basic2k/probe/' + f).boot();
  h.type('NEW\r'); h.sec(0.5);
  for (const l of L) { h.type(l + '\r'); h.sec(+(process.env.W || 0.8)); }
  const g = h.mz.gram[plane], rows = [];
  for (let y = box[1]; y < box[1] + box[3]; y++) { let s = ''; for (let x = box[0]; x < box[0] + box[2]; x++) s += (g[y * 80 + (x >> 3)] >> (x & 7)) & 1 ? '#' : '.'; rows.push(s); }
  pics.push({ rows, all: Buffer.from(g).toString('hex'), scr: h.scr().split('\n').filter(x => x.trim()).slice(-3).join(' | ') });
}
pics[0].rows.forEach((r, i) => console.log(String(box[1] + i).padStart(3) + ' ' + r + (pics[1] ? '  ' + (pics[1].rows[i] === r ? ' ' : '*') + pics[1].rows[i] : '')));
pics.forEach(p => console.log(p.scr));
if (pics[1]) console.log('whole plane', pics[0].all === pics[1].all ? 'SAME' : 'DIFFERENT');
