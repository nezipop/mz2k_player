// basic2k_list_test.js -- LIST shows the text of REM and DATA as it is: bytes 80h-FFh in it (kana: ｱ = B1h ...) are not names
//   (the real MZ-1Z001/2 BASIC lists them raw; seen 2026-12-04 with a game whose DATA text is kana without quotes).
//   REM: to the end of the line (a ':' is text); DATA: to a ':' outside quotes, then names again.
'use strict';
const path = require('path'), R = path.join(__dirname, '..');
const ours = require(R + '/basic2k/probe/h2k.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
for (const f of ['2KBASIC.mzt', '2KBASICC.mzt', '2KBASICSD.mzt', '2KBASICCSD.mzt']) {
  const h = ours.boot(R + '/basic2k/out/' + f); h.sec(0.3);
  for (const l of ['10 REM QQQQ:PRINT', '20 DATA QQQQ,"Q:Q":PRINT 1', '30 DATA QQQQ']) { h.type(l + '\r'); h.sec(0.3); }
  const ram = h.mz.ram;
  // QQQQ -> codes that are names (AFh = STRING$( and so on) and the kana-like B1h-B4h
  let n = 0;
  for (let a = 0x4000; a < 0xf000; a++) if (ram[a] === 0x51 && ram[a + 1] === 0x51 && ram[a + 2] === 0x51 && ram[a + 3] === 0x51 && ram[a - 1] !== 0x22 && ram[a + 4] !== 0x51) { ram[a] = 0xb1; ram[a + 1] = 0xaf; ram[a + 2] = 0xc4; ram[a + 3] = 0x8e; n++; }
  const raw = [0xb1, 0xaf, 0xc4, 0x8e];
  h.type('LIST\r'); h.sec(1);
  const rows = h.scr().split('\n').map(x => x.trimEnd());
  // the screen shows kana as '.' in h.scr(): read the character codes from the text V-RAM instead
  const w = h.mz.e8 & 0x20 ? 80 : 40, line = (r) => Array.from(h.mz.txt.slice(r * w, r * w + w));
  const text = []; for (let r = 0; r < 25; r++) text.push(line(r));
  const flat = text.map(c => c.map(x => x === 0 ? 32 : x));
  const find = pat => flat.findIndex(c => pat.every((v, i) => c[i] === v));
  const s = x => Array.from(x).map(ch => ch.charCodeAt(0));
  ok(f + ': patched ' + n + ' texts', n >= 3, '');
  const r10 = find(s(' 10 REM ')), r20 = find(s(' 20 DATA')), r30 = find(s(' 30 DATA'));
  const at = (r, off) => flat[r].slice(off, off + 4);
  ok(f + ': REM text raw', r10 >= 0 && String(at(r10, 8)) === String(raw), r10 >= 0 ? String(at(r10, 8)) : rows.join('|'));
  ok(f + ': DATA text raw', r20 >= 0 && String(at(r20, 9)) === String(raw), r20 >= 0 ? String(at(r20, 9)) : '');
  ok(f + ': DATA: ":" in quotes stays, the statement after ":" is a name', /Q:Q":PRINT 1/.test(rows.join('')) || /Q:Q\"\s*:PRINT/.test(rows.join('')), rows.join('|').slice(0, 160));
  ok(f + ': DATA line 30 raw', r30 >= 0 && String(at(r30, 9)) === String(raw));
  // control codes inside a string: shown as characters (the real BASIC puts the code itself on the screen), the screen keeps still
  const g = ours.boot(R + '/basic2k/out/' + f); g.sec(0.3);
  g.type('10 PRINT"QQQQQQQQ"\r'); g.sec(0.3);
  const gm = g.mz.ram; let a0 = -1;
  for (let a = 0x4000; a < 0xf000; a++) if (gm[a] === 0x22 && gm[a + 1] === 0x51 && gm[a + 8] === 0x51 && gm[a + 9] === 0x22 && gm[a + 10] === 0x0d) a0 = a + 1;
  [0x0c, 0x0e, 0x01, 0x1b, 0x08, 0x07, 0x10, 0x1f].forEach((v, i) => { gm[a0 + i] = v; });
  g.type('LIST\r'); g.sec(1);
  const gw = g.mz.e8 & 0x20 ? 80 : 40; const gt = Array.from(g.mz.txt.slice(0, 25 * gw));
  let gr = -1; for (let y = 24; y >= 0; y--) if (gt[y * gw + 1] === 0x31 && gt[y * gw + 2] === 0x30) { gr = y; break; }
  const got = gr >= 0 ? gt.slice(gr * gw + 10, gr * gw + 18).join() : 'no line';
  ok(f + ': LIST of a string with control codes: the codes as characters', a0 > 0 && got === '12,14,1,27,8,7,16,31', got);
}
console.log(bad ? bad + ' FAILED' : 'BASIC2K LIST OK'); process.exit(bad ? 1 : 0);
