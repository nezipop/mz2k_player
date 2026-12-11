// run.js -- run the MZ in node and save the screen.
//   node test/run.js [--model mz2000|mz2200|mz80b] [--ipl rom/IPL.ROM] [--font rom/FONT.ROM] [--d88 a.d88]
//                    [--secs 10] [--png out.png] [--keys "t:row:mask:down,..."] [--green] [--trace]
'use strict';
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const { MZ } = require('../web/js/mz.js');
const a = process.argv.slice(2), opt = {};
for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); opt[k] = (a[i + 1] && !a[i + 1].startsWith('--')) ? a[++i] : true; }
function png(file, w, h, px) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; for (let x = 0; x < w; x++) { const v = px[y * w + x], o = y * (w * 4 + 1) + 1 + x * 4; raw[o] = v & 255; raw[o + 1] = (v >> 8) & 255; raw[o + 2] = (v >> 16) & 255; raw[o + 3] = 255; } }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
function makeMZ() {
  const mz = new MZ({ model: opt.model, ipl: opt.ipl ? fs.readFileSync(opt.ipl) : null, seed: 7 });
  if (opt.d88) mz.fdc.insert(0, fs.readFileSync(opt.d88), path.basename(opt.d88));
  if (opt.d88b) mz.fdc.insert(1, fs.readFileSync(opt.d88b));
  if (opt.snap) { mz.loadSnapshot(fs.readFileSync(opt.snap)); if (opt.start) mz.cpu.pc = parseInt(opt.start, 16); }
  if (opt.diskfile) {   // --diskfile "NAME": start a program on the disk in drive 1 directly (as the player's button does)
    const f = mz.diskFiles(0).find(x => x.name === opt.diskfile);
    if (!f) throw new Error('no file ' + opt.diskfile + ' in ' + JSON.stringify(mz.diskFiles(0)));
    mz.runFile(f.name, mz.readDiskFile(0, f), f.load, f.exec, 'disk');
  }
  if (opt.mzt) for (const f of String(opt.mzt).split('+')) mz.tape.load(fs.readFileSync(f), true);
  return mz;
}
module.exports = { png, makeMZ };
if (require.main === module) {
  const mz = makeMZ();
  const font = opt.font ? { rom: fs.readFileSync(opt.font) } : { f16: require('../web/js/font16.js').MZFONT16 || globalThis.MZFONT16 };
  const keys = (opt.keys && opt.keys !== true ? opt.keys.split(',') : []).map(s => s.split(':').map(Number)).sort((x, y) => x[0] - y[0]);
  const secs = +(opt.secs || 5), step = 4000000 / 50;
  let ki = 0, sp = 0;
  mz.onspeaker = () => sp++;
  const ports = {};
  if (opt.trace) { const io = mz.cpu.io, i0 = io.inp, o0 = io.outp; io.inp = p => { const k = 'in' + (p & 255).toString(16); ports[k] = (ports[k] || 0) + 1; return i0(p); }; io.outp = (p, v) => { const k = 'out' + (p & 255).toString(16); ports[k] = (ports[k] || 0) + 1; o0(p, v); }; }
  const t0 = Date.now();
  while (mz.cpu.t < secs * 4000000) {
    while (ki < keys.length && keys[ki][0] * 4000000 <= mz.cpu.t) { const k = keys[ki++]; mz.key(k[1], k[2], k[3]); }
    mz.run(step);
  }
  const px = new Uint32Array(640 * 400);
  mz.render400(px, font, opt.green ? 'green' : 'color');
  png(opt.png || '/tmp/mz.png', 640, 400, px);
  let txt = ''; const cols = mz.e8 & 0x20 ? 80 : 40;
  for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < cols; c++) { const ch = mz.txt[r * cols + c]; l += ch >= 0x20 && ch < 0x7f ? String.fromCharCode(ch) : ch ? '.' : ' '; } if (l.trim()) txt += l.trimEnd() + '\n'; }
  console.log(txt.trimEnd());
  console.log(`tape ${mz.tape.playing ? 'playing' : 'stopped'} at ${(mz.tape.pos / 4e6).toFixed(1)} s; pc ${mz.cpu.pc.toString(16)} ipl-mode ${mz.iplMode} speaker ${sp} disk reads ${mz.fdc.reads} boot ${JSON.stringify(mz.bootInfo || null)} ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (opt.trace) console.log(JSON.stringify(ports));
}
