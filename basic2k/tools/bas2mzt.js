// bas2mzt.js -- a BASIC program in text -> an MZT, by typing it into 2K BASIC / 2K COLOR BASIC (so it is coded as they code
//   it) and taking the program from memory in the tape's form (each line led by its length; MZ-1Z001: load 545Ch,
//   MZ-1Z002: 655Ch).  Every line typed is checked against LIST.
//   node basic2k/tools/bas2mzt.js prog.bas out.mzt "NAME" [--color]
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
const a = process.argv.slice(2), color = a.includes('--color'), [src, out, name] = a.filter(x => !x.startsWith('--'));
const h = require(R + '/basic2k/probe/h2k.js').boot(R + '/basic2k/out/' + (color ? '2KBASICC.mzt' : '2KBASIC.mzt'));
const lines = fs.readFileSync(src, 'utf8').split('\n').map(l => l.trimEnd()).filter(l => l);
for (const l of lines) { if (l.length > 250) throw new Error('too long: ' + l.slice(0, 20)); h.type(l + '\r'); h.sec(0.2 + l.length / 30); }
const top = color ? 0x655C : 0x545C, m = h.mz.ram, body = [];
let p = top, n = 0;
for (;;) {
  const next = m[p] | m[p + 1] << 8; if (!next) break;
  const len = next - p; for (let i = 0; i < len; i++) body.push(i === 0 ? len & 255 : i === 1 ? len >> 8 : m[p + i]);
  p = next; n++;
}
body.push(0, 0);
if (n !== lines.length) throw new Error('lines in memory ' + n + ', in the text ' + lines.length);
const hd = new Uint8Array(128); hd[0] = 2; hd.fill(0x0D, 1, 18);
for (let i = 0; i < Math.min(16, name.length); i++) hd[1 + i] = name.charCodeAt(i);
hd[18] = body.length & 255; hd[19] = body.length >> 8; hd[20] = top & 255; hd[21] = top >> 8;
fs.writeFileSync(out, Buffer.concat([Buffer.from(hd), Buffer.from(body)]));
console.log(out + ': ' + n + ' lines, ' + body.length + ' bytes');
