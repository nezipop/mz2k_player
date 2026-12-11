// sd_device.js -- a stand-in for the MZ-2000_SD board (the 8255 at A0h-A3h and what sits behind it), for tests only.
//   Written from the protocol seen from the computer's side (basic2k/SD_NOTES.md), not from the board's firmware: the
//   commands 91h / 92h / 93h / 94h / 83h as the 1Z001SD and the EXT-ROM use them.  Files are MZT images in a Map (UPPERCASE name
//   without .MZT -> Buffer).  attach(mz, files) hooks the machine's inp / outp; returns {log, files, break}.
'use strict';
function attach(mz, files, opt) {
  opt = opt || {};
  const dev = { files, log: [], bytesIn: 0, bytesOut: 0, pageSize: opt.pageSize || 20, keys: [] };
  let pa = 0, pc7 = 0, half = 0, hi = 0, hold = 0;
  const q = [];
  const out = b => q.push(b & 255);
  const nameOf = hdr => { let s = ''; for (let i = 1; i < 18 && hdr[i] !== 0x0d && hdr[i] !== 0; i++) s += String.fromCharCode(hdr[i]); return s; };
  const norm = s => s.replace(/[\r\0]+.*$/s, '').trim().toUpperCase().replace(/\.MZT$/, '');
  function* proto() {
    for (;;) {
      const c = yield;
      dev.log.push(c.toString(16));
      if (opt.fail && opt.fail[c] !== undefined) { out(opt.fail[c]); continue; }
      if (c === 0x91) {
        out(0); const hdr = []; for (let i = 0; i < 128; i++) hdr.push(yield);
        dev.hdr = Buffer.from(hdr); dev.log.push('hdr ' + nameOf(hdr)); out(0);
      } else if (c === 0x92) {
        out(0); const lo = yield, hi2 = yield, size = lo | hi2 << 8; out(0);
        const body = []; for (let i = 0; i < size; i++) body.push(yield);
        const nm = (opt.saveName ? opt.saveName(dev.hdr) : nameOf(dev.hdr)).toUpperCase();
        if (files.has(nm) && opt.noOverwrite) { dev.log.push('exist'); } else files.set(nm, Buffer.concat([dev.hdr, Buffer.from(body)]));
        dev.log.push('saved ' + nm + ' ' + size);
      } else if (c === 0x93) {
        out(0); let name = ''; for (let i = 0; i < 32; i++) name += String.fromCharCode(yield); const cr = yield;
        dev.log.push('name [' + name.replace(/\r/g, '|') + '] cr=' + cr);
        const f = files.get(norm(name));
        if (!f) { out(0xF1); continue; }
        dev.cur = f; out(0); out(0); for (let i = 0; i < 128; i++) out(f[i]); out(0);
      } else if (c === 0x94) {
        out(0); out(0); out(0); const lo = yield, hi2 = yield, size = lo | hi2 << 8;
        for (let i = 0; i < size; i++) out(dev.cur[128 + i] === undefined ? 0 : dev.cur[128 + i]);
        out(0);
      } else if (c === 0x83) {
        out(0); const fb = []; for (let i = 0; i < 33; i++) fb.push(yield); let flt = ''; for (const b of fb) { if (b === 0) break; flt += String.fromCharCode(b); }
        flt = flt.trim().toUpperCase();
        const names = [...files.keys()].sort().filter(n => n.startsWith(flt));
        let i = 0;
        while (i < names.length) {
          for (let k = 0; k < dev.pageSize && i < names.length; k++, i++) { for (const ch of names[i] + '.MZT') out(ch.charCodeAt(0)); out(0); }
          if (i < names.length) {
            out(0xFE); const r = yield;
            if (r === 0xFF) break;
            if (r === 0x42) i = Math.max(0, i - dev.pageSize * 2);   // back
          }
        }
        out(0xFF); out(0);
      } else { out(0xF4); }
    }
  }
  let gen = proto(); gen.next();
  const feed = b => { dev.bytesIn++; gen.next(b); };
  const oi = mz.inp.bind(mz), oo = mz.outp.bind(mz);
  mz.inp = function (p, ...a) {
    p &= 255;
    if (p === 0xA1) return q.length ? q[0] : 0;
    if (p === 0xA2) { if (hold > 0 && --hold === 0 && q.length) pc7 = 1; return pc7 ? 0x80 : 0; }
    if (p === 0xA0 || p === 0xA3) return 0;
    return oi(p, ...a);
  };
  mz.outp = function (p, v, ...a) {
    const pp = p & 255;
    if (pp === 0xA0) { pa = v & 15; return; }
    if (pp === 0xA2) return;
    if (pp === 0xA3) {
      if (v === 0x8A) { half = 0; pc7 = 0; hold = 0; if (opt.resetClears !== false) { q.length = 0; } return; }
      if (v === 5) {
        if (q.length && pc7) { q.shift(); dev.bytesOut++; pc7 = 0; }
        else { if (half === 0) { hi = pa; half = 1; } else { half = 0; feed(hi << 4 | pa); } pc7 = 1; }
      } else if (v === 4) { pc7 = 0; if (q.length) hold = 3; }
      return;
    }
    return oo(p, v, ...a);
  };
  dev.detach = () => { mz.inp = oi; mz.outp = oo; };
  return dev;
}
module.exports = { attach };
