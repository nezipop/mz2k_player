// blist.js -- list an MZ-1Z001 BASIC program in an MZT (the first type-2 file), and count the statements / functions used
//   node basic2k/tools/blist.js prog.mzt [--count] [--from N] [--to N]
'use strict';
const fs = require('fs'), { ST, ST2, FN } = require('./kwdata.js');
const a = process.argv.slice(2), f = a.find(x => !x.startsWith('--') && !/^\d+$/.test(x));
const opt = n => { const i = a.indexOf('--' + n); return i < 0 ? null : a[i + 1]; };
const b = fs.readFileSync(f);
let p = 0; while (p + 128 <= b.length && b[p] !== 2) p += 128 + (b[p + 18] | b[p + 19] << 8);
const size = b[p + 18] | b[p + 19] << 8, body = b.slice(p + 128, p + 128 + size);
const from = +(opt('from') || 0), to = +(opt('to') || 65535), count = {};
let q = 0;
while (q + 4 <= body.length) {
  const len = body[q] | body[q + 1] << 8; if (!len) break;
  const no = body[q + 2] | body[q + 3] << 8; let s = '', k = q + 4, quote = false, raw = false;
  while (k < q + len - 1) {
    const c = body[k++];
    if (quote || raw) { if (c === 0x22) quote = !quote; s += c >= 32 && c < 127 ? String.fromCharCode(c) : '{' + c.toString(16) + '}'; if (raw === ':' && c === 0x3A && !quote) raw = false; continue; }
    if (c === 0x22) { quote = true; s += '"'; continue; }
    if (c === 0x80) { const n = ST[body[k] - 0x80] || ST2[body[k] - 0x80] || '{80' + body[k].toString(16) + '}'; k++; s += n; count[n] = (count[n] || 0) + 1; if (n === 'REM') raw = true; if (n === 'DATA') raw = ':'; continue; }
    if (c >= 0x80) { const n = FN[c] || '{' + c.toString(16) + '}'; s += n; count[n] = (count[n] || 0) + 1; continue; }
    s += c >= 32 && c < 127 ? String.fromCharCode(c) : '{' + c.toString(16) + '}';
  }
  if (no >= from && no <= to && !a.includes('--count')) console.log(no + ' ' + s);
  q += len;
}
if (a.includes('--count')) console.log(Object.entries(count).sort((x, y) => y[1] - x[1]).map(([n, c]) => n + ' ' + c).join(', '));
