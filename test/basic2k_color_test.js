// basic2k_color_test.js -- 2K COLOR BASIC (out/2KBASICC.mzt) against MZ-1Z002 (rom/BASIC_1Z002.mzt, not shipped): the
//   three G-RAM pages, F4h-F7h and the text screen the same after the same lines (COLOR, CCOLOR, GRAPH by colours,
//   CONSOLE M / P, SET / RESET / LINE / BLINE / PATTERN with [m, Wa]; random lines made here, the same for both)
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
if (!fs.existsSync(R + '/rom/BASIC_1Z002.mzt') || !fs.existsSync(R + '/basic2k/out/2KBASICC.mzt')) { console.log('skipped'); process.exit(0); }
const { bootC } = require(R + '/basic2k/probe/hc.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
let seed = +(process.env.SEED || 2468); const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >>> 16) % n; };
const run = (lines, wait, max) => {
  const res = [];
  for (const which of ['real', 'ours']) {
    const h = bootC(which);
    for (const l of lines) { h.type(l + '\r'); h.sec((wait || 0.3) + l.length / 40); }
    h.type('RUN\r'); h.sec(1);
    for (let i = 0; i < (max || 400) && !/Ready\s*\.?\s*$/.test(h.scr().trimEnd()); i++) h.sec(0.5);
    const m = h.mz; res.push({ g: m.gram.map(p => Buffer.from(p).toString('hex')).join(''), p: [m.f4, m.f5, m.f6, m.f7, m.pa].join(','), s: h.scr() });
  }
  return res;
};
const same = (name, r) => {
  ok(name + ': G-RAM the same', r[0].g === r[1].g, (r[0].g.match(/[1-9a-f]/g) || []).length + ' digits set; ' + r[0].s.split('\n').filter(x => x.trim()).slice(-2).join(' | '));
  ok(name + ': F4h-F7h, port A the same', r[0].p === r[1].p, r[0].p + ' / ' + r[1].p);
  const d = r[0].s.split('\n').map((x, i) => [x, r[1].s.split('\n')[i]]).filter(([a, b]) => a !== b && !/^\.?$/.test(a + b));
  ok(name + ': the screen the same', !d.length, d.length ? JSON.stringify(d[0]) : '');
};
const tl = s => s.split('\n').filter(x => x.trim() && x.trim() !== '.').slice(-2).join('|');
const pt = (w, h) => (rnd(8) ? rnd(w) : rnd(w + 40)) + ',' + (rnd(8) ? rnd(h) : rnd(h + 30));
const pen = () => { const k = rnd(5); return k === 0 ? '' : k === 1 ? '[' + rnd(8) + ']' : k === 2 ? '[,W' + rnd(2) + ']' : '[' + rnd(8) + ',W' + rnd(2) + ']'; };
for (const mode of ['GN', 'GH']) {
  const w = mode === 'GN' ? 320 : 640, L = ['10 CONSOLE ' + mode + ':COLOR ,O7'];
  let n = 20;
  for (let i = 0; i < 50; i++) {
    const k = rnd(12);
    let s = rnd(3) ? '' : 'COLOR ' + (rnd(2) ? '@' : '') + rnd(8) + (rnd(2) ? ',,W' + rnd(2) : '') + ':';
    if (k === 0) s += 'SET' + pen() + ' ' + pt(w, 200) + ':RESET' + pen() + ' ' + pt(w, 200);
    else if (k === 1 || k === 2) s += 'LINE' + pen() + ' ' + pt(w, 200) + ',' + pt(w, 200) + (rnd(2) ? ',' + pt(w, 200) : '');
    else if (k === 3) s += 'BLINE' + pen() + ' ' + pt(w, 200) + ',' + pt(w, 200);
    else if (k === 4) { const m = (1 + rnd(24)) * (rnd(2) ? 1 : -1); let t = ''; for (let j = 0, c = rnd(12); j < c; j++) t += '+CHR$(' + rnd(256) + ')'; s += 'POSITION ' + rnd(w) + ',' + rnd(200) + ':PATTERN' + pen() + ' ' + m + ',""' + t; }
    else if (k === 5) s += 'A=A+POINT(' + rnd(w) + ',' + rnd(200) + ')*' + (1 + rnd(9)) + ':B=B+POSH+POSV';
    else if (k === 6) s += ['GRAPH I' + rnd(4), 'GRAPH O' + rnd(4) + rnd(4), 'GRAPH C' + rnd(8), 'GRAPH F' + rnd(8), 'COLOR ,O' + rnd(8)][rnd(5)];
    else if (k === 7) s += ['CCOLOR ' + (rnd(2) ? '@' : '') + rnd(8) + ',' + rnd(8), 'CONSOLE P', 'CONSOLE M', 'CCOLOR ,' + rnd(8)][rnd(4)];
    else if (k === 9) { const a = ['', ',' + (rnd(4) ? (rnd(200) / 100) : ''), ',' + (rnd(3) ? (rnd(250) / 100) : '') + ',' + ((rnd(1400) - 700) / 100) + ',' + ((rnd(1400) - 700) / 100) + (rnd(2) ? ',O' : '')][rnd(3)];
      s += 'CIRCLE' + pen() + ' ' + (rnd(w + 200) - 100) + ',' + (rnd(300) - 50) + ',' + rnd(rnd(4) ? 60 : 400) + a; }
    else if (k === 8) s += 'BOX' + pen() + ' ' + rnd(w) + ',' + rnd(200) + ',' + rnd(w) + ',' + rnd(200) + ['', ',F', ',F' + rnd(8)][rnd(3)] + ':B=B+POSH+POSV'
    else s += 'LINE' + pen() + ' ' + pt(w, 200) + ',' + pt(w, 200) + ':BLINE' + pen() + ' ' + pt(w, 200) + ',' + pt(w, 200);
    L.push(n + ' ' + s); n += 10;
  }
  L.push(n + ' PRINT A;B;POSH;POSV');
  if (process.env.DUMPL === mode) { console.log(L.join('\n')); process.exit(0); }
  if (process.env.BISECT === mode) {
    let lo = 1, hi = L.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; const r = run(L.slice(0, m + 1).concat([L[L.length - 1]])); if (r[0].g === r[1].g && r[0].p === r[1].p && tl(r[0].s) === tl(r[1].s)) lo = m + 1; else hi = m; }
    console.log('first different line: ' + L[lo]);
  }
  same(mode + ' random colour graphics', run(L));
}
// PAINT: random lines and dots in small boxes, then PAINTs from a few points (with and without boundary colours)
for (const mode of ['GN', 'GH']) {
  const L = ['10 CONSOLE ' + mode + ':COLOR ,O7'];
  let n = 20;
  for (let b = 0; b < 3; b++) {
    const x0 = rnd(200), y0 = rnd(120), w = 30 + rnd(50), hh = 20 + rnd(40);
    const bc = 1 + rnd(7);
    L.push(n + ' BOX[' + bc + ']' + x0 + ',' + y0 + ',' + (x0 + w) + ',' + (y0 + hh)); n += 10;
    for (let i = 0; i < 4; i++) { L.push(n + ' LINE[' + rnd(8) + ']' + (x0 + rnd(w)) + ',' + (y0 + rnd(hh)) + ',' + (x0 + rnd(w)) + ',' + (y0 + rnd(hh)) + ':SET[' + rnd(8) + ']' + (x0 + rnd(w)) + ',' + (y0 + rnd(hh))); n += 10; }
    for (let i = 0; i < 3; i++) { let bs = ''; for (let j = 0, c = rnd(4); j < c; j++) bs += ',' + rnd(8); L.push(n + ' PAINT' + pen() + ' ' + (x0 + 1 + rnd(w - 1)) + ',' + (y0 + 1 + rnd(hh - 1)) + ',' + bc + bs); n += 10; }
  }
  same(mode + ' PAINT', run(L, 0, 2400));
}
// PAINT in GN works on the 640 dots across, one at a time (MZ-1Z002): a GN dot whose two halves are of different colours
//   (a checker made by machine code, as JIKEN's title) -- G-RAM written dot by dot, then PAINT from a dot's left half
{
  const colours = [0, 5, 2, 7, 1];
  for (let k = 0; k < 4; k++) {
    const g = [new Uint8Array(0x4000), new Uint8Array(0x4000), new Uint8Array(0x4000)];
    const x0 = rnd(20), y0 = 40 + rnd(60), bw = 8 + rnd(10), bh = 4 + rnd(8);
    for (let y = y0; y < y0 + bh; y++) for (let X = 2 * x0; X < 2 * (x0 + bw); X++) {
      const c = rnd(3) ? colours[1 + (X & 1) * 1] : colours[rnd(5)];     // mostly a checker of 5 and 2, some others
      for (let p = 0; p < 3; p++) if (c >> p & 1) g[p][y * 80 + (X >> 3)] |= 1 << (X & 7);
    }
    const bs = []; for (let j = 0, n = rnd(3); j < n; j++) bs.push(rnd(8));
    const cmd = 'PAINT[' + (1 + rnd(7)) + ']' + (x0 + rnd(bw)) + ',' + (y0 + rnd(bh)) + (bs.length ? ',' + bs.join(',') : '');
    const res = ['real', 'ours'].map(which => {
      const h = bootC(which); h.type('CONSOLE GN\r'); h.sec(1);
      g.forEach((b, p) => h.mz.gram[p].set(b));
      h.type(cmd + '\r'); h.sec(1);
      for (let i = 0; i < 400 && !/Ready\s*\.?\s*$/.test(h.scr().trimEnd()); i++) h.sec(0.5);
      return h.mz.gram.map(p => Buffer.from(p).toString('hex')).join('');
    });
    ok('GN PAINT by dots (' + cmd + ')', res[0] === res[1], 'checker box ' + bw + ' x ' + bh);
  }
}
// errors and LIST (typed directly, after the screen is cleared)
same('errors, LIST', run(['PRINT CHR$(6);', 'COLOR 9', 'SET[2,]1,1', 'SET[4,W2]1,1', 'SET[8]1,1', 'CCOLOR 8', 'COLOR ,O8', 'GRAPH I4',
  'SET[5', 'COLOR ,W2', 'BOX 1,2,3', 'BOX 1,2,3,4,F8', 'BOX 1,2,3,4,G', 'BOX -1,2,3,4', 'BOX 0,0,330,10', 'PAINT 1,2,0,1,2,3,4,5,6,7', 'PAINT 1,2,8', 'PAINT 400,2', 'PAINT 1', 'PAINT[9]1,2', 'PAINT 1,2,', 'PAINT[3]1,2,,1', 'CIRCLE 1,2', 'CIRCLE 1,2,-3', 'CIRCLE 20000,2,3', 'CIRCLE 1,2,3,1,2,', 'CIRCLE 1,2,3,1,2,3,P', 'CIRCLE 1,2,3,-1', 'CIRCLE 1,2,16384', '10 COLOR@3,O5,W1:CCOLOR@6,2:SET[3,W0]5,5:LINE[,W1]1,2,3,4:BLINE[7]1,1,9,9:PATTERN[2]1,"A":GRAPH I2,C,F3,O13', 'LIST']));
console.log(bad ? bad + ' FAILED' : 'BASIC2K COLOR OK');
process.exit(bad ? 1 : 0);
