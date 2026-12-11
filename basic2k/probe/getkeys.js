// getkeys.js -- what GET A$ (and GET B, --num) gives for each key: MZ-1Z001, or 2K BASIC (--ours); SHIFT held (--shift)
'use strict';
const path = require('path'), R = path.join(__dirname, '..', '..');
const a = process.argv.slice(2), h = require(R + '/basic2k/probe/' + (a.includes('--ours') ? 'h2k.js' : 'h.js')).boot();
require(R + '/web/js/keymap.js'); const K = globalThis.MZKEYS;
const T = (s, w) => { h.type(s + '\r'); h.sec(w || 0.4); };
T('NEW'); T('5 LIMIT $7FFF:N=0');
if (a.includes('--num')) { T('10 GET B:IF B=0 THEN 20'); T('15 POKE 32768+N,B:N=N+1'); } else { T('10 GET A$:IF A$="" THEN 20'); T('15 POKE 32768+N,ASC(A$):N=N+1'); }
T('20 POKE $8100,N:GOTO 10');
h.type('RUN\r'); h.sec(0.5);
const out = [];
const order = []; K.NAMES.forEach((r, row) => r.forEach((n, bit) => { if (n && n !== 'BREAK' && n !== 'SHIFT') order.push([n, row, bit]); }));
order.sort((x, y) => (/^F\d/.test(x[0]) ? 1 : 0) - (/^F\d/.test(y[0]) ? 1 : 0));
order.forEach(([n, row, bit]) => {
  {
  const before = h.mz.ram[0x8100];
  if (a.includes('--shift')) h.mz.key(11, 4, 1);
  h.sec(0.05); h.mz.key(row, 1 << bit, 1); h.sec(0.1); h.mz.key(row, 1 << bit, 0); h.sec(0.1);
  if (a.includes('--shift')) h.mz.key(11, 4, 0); h.sec(0.1);
  const got = []; for (let i = before; i < h.mz.ram[0x8100]; i++) got.push(h.mz.ram[0x8000 + i]);
  out.push(n + '=' + (got.join('/') || '-'));
  }
});
console.log(out.join('  '));if(a.includes('--scr'))console.log(h.scr());
