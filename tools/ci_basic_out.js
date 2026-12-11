// ci_basic_out.js -- where 2K BASIC cannot be assembled (no z80as, e.g. GitHub Actions), make basic2k/out/2KBASIC.mzt,
//   2KBASICC.mzt and 2KBASICB.mzt from the copies the page carries (web/js/basic2k.js, written by basic2k/tools/mkweb.js
//   from the same build), so that the tests that read them run on what is published.  A file already there is kept.
//   node tools/ci_basic_out.js
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..'), out = path.join(R, 'basic2k', 'out');
require(path.join(R, 'web', 'js', 'basic2k.js'));
fs.mkdirSync(out, { recursive: true });
for (const [g, file] of [['MZBASIC2K', '2KBASIC.mzt'], ['MZBASIC2KC', '2KBASICC.mzt'], ['MZBASIC2KB', '2KBASICB.mzt']]) {
  const f = path.join(out, file), b = globalThis[g];
  if (fs.existsSync(f)) { console.log(file + ': kept'); continue; }
  const body = b.bytes(), h = new Uint8Array(128).fill(0);
  h[0] = 1; h.fill(0x0d, 1, 18); for (let i = 0; i < b.name.length && i < 16; i++) h[1 + i] = b.name.charCodeAt(i);
  h[0x12] = body.length & 255; h[0x13] = body.length >> 8; h[0x14] = b.load & 255; h[0x15] = b.load >> 8; h[0x16] = b.exec & 255; h[0x17] = b.exec >> 8;
  fs.writeFileSync(f, Buffer.concat([Buffer.from(h), Buffer.from(body)]));
  console.log(file + ': ' + body.length + ' bytes (from web/js/basic2k.js)');
}
