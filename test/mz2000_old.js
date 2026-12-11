// mz2000.js -- an MZ-2000 just big enough for the game.  A port of the Python model (sim.py's MZ and Mem).
//   No Sharp ROM is used: the boot (IPL) is done here by reading the disk's IPLPRO record.
//   memory: 64 K RAM; E8h bit 7 = 1, bit 6 = 0: graphics V-RAM at C000h..FFFFh (the plane of F7h bits 0..1)
//           E8h bit 7 = 1, bit 6 = 1: text V-RAM at D000h..DFFFh
//   ports:  E8h (8255 port A: key strobe + V-RAM switches), EAh keys, E5h timer, E3h speaker, F6h / F7h graphics, D8h..DDh disk
(function (g) {
  'use strict';
  const Z80 = g.Z80 || require('../web/js/z80.js').Z80;
  const FDC = g.FDC || require('./fdc_old.js').FDC;
  const TICK = 131072;             // 32.768 ms at 4 MHz
  const CPU_HZ = 4000000;

  class MZ2000 {
    constructor(d88, opt) {
      opt = opt || {};
      const self = this;
      this.ram = new Uint8Array(65536);
      this.gram = [new Uint8Array(16384), new Uint8Array(16384), new Uint8Array(16384)];   // blue, red, green
      this.txt = new Uint8Array(4096);
      this.e8 = 0x40; this.f7 = 1; this.f6 = 0;
      this.keys = new Uint8Array(16);          // keys[row] = the bits of the keys held down
      this.t0 = 0;
      this.dirty = true;                       // the screen changed since the last draw
      this.onspeaker = null;                   // (t, value): writes to port E3h, for the sound (later)
      this.fdc = new FDC(d88);
      const ram = this.ram, gram = this.gram, txt = this.txt;
      const mem = {
        rd(a) {
          if (a >= 0xC000) {
            const m = self.e8 & 0xC0;
            if (m === 0x80) { const p = self.f7 & 3; return p ? gram[p - 1][a - 0xC000] : 0xff; }
            if (m === 0xC0 && a < 0xE000 && a >= 0xD000) return txt[a - 0xD000];
          }
          return ram[a];
        },
        wr(a, v) {
          if (a >= 0xC000) {
            const m = self.e8 & 0xC0;
            if (m === 0x80) { const p = self.f7 & 3; if (p) gram[p - 1][a - 0xC000] = v; self.dirty = true; return; }
            if (m === 0xC0) {
              if (a >= 0xD000 && a < 0xE000) { txt[a - 0xD000] = v; self.dirty = true; }
              return;
            }
          }
          ram[a] = v;
        }
      };
      const io = {
        inp(p) {
          p &= 255;
          if (p === 0xE5) return 5 - Math.floor((self.cpu.t - self.t0) / TICK) % 5;
          if (p === 0xEA) return self.e8 & 0x10 ? ~self.keys[self.e8 & 0x0f] & 0xff : 0xff;
          if (p === 0xE8) return self.e8;
          if (p >= 0xD8 && p <= 0xDD) return self.fdc.inp(p);
          return 0xff;
        },
        outp(p, v) {
          p &= 255;
          if (p === 0xE8) self.e8 = v;
          else if (p === 0xF7) self.f7 = v;
          else if (p === 0xF6) { self.f6 = v; self.dirty = true; }
          else if (p === 0xE3) { if (self.onspeaker) self.onspeaker(self.cpu.t, v); }
          else if (p >= 0xD8 && p <= 0xDD) self.fdc.out(p, v);
        }
      };
      this.cpu = new Z80(mem, io);
      // RAM is not zero at power on
      if (opt.ram) ram.set(opt.ram);
      else {
        let s = opt.seed || 1;
        for (let i = 0x8000; i < 0xC000; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; ram[i] = s >>> 24; }
      }
      this.boot();
    }
    // what the IPL does: record 0 = "IPLPRO" + name + size, load address, start address, first record
    boot() {
      const ipl = this.fdc.record(0);
      const sig = String.fromCharCode.apply(null, ipl.subarray(1, 7));
      if (ipl[0] !== 1 || sig !== 'IPLPRO') throw new Error('起動できるディスクではありません (IPLPRO がない)');
      let name = '';
      for (let i = 7; i < 0x14 && ipl[i] !== 0x0D; i++) name += String.fromCharCode(ipl[i]);
      const size = ipl[0x14] | (ipl[0x15] << 8), load = ipl[0x16] | (ipl[0x17] << 8), exe = ipl[0x18] | (ipl[0x19] << 8);
      let rec = ipl[0x1E] | (ipl[0x1F] << 8);
      for (let n = 0; n < size; n += 256, rec++) {
        const r = this.fdc.record(rec);
        this.ram.set(n + 256 <= size ? r : r.subarray(0, size - n), load + n);
      }
      this.cpu.pc = exe;
      this.bootName = name; this.bootInfo = { size, load, exe };
    }
    // run for dt T states
    run(dt) {
      const c = this.cpu, lim = c.t + dt;
      while (c.t < lim) c.step();
    }
    key(row, mask, down) {
      if (down) this.keys[row] |= mask; else this.keys[row] &= ~mask;
    }
    // draw the screen into 640 x 200 RGBA (Uint32Array, little endian ABGR).  font: 256 x 8 bytes, bit 7 = left
    render(px, font) {
      const B = this.gram[0], R = this.gram[1], G = this.gram[2];
      let o = 0;
      for (let a = 0; a < 16000; a++) {
        const b = B[a], r = R[a], gg = G[a];
        if ((b | r | gg) === 0) { for (let k = 0; k < 8; k++) px[o++] = 0xff000000; continue; }
        for (let k = 0; k < 8; k++) {
          px[o++] = 0xff000000 | ((r >> k & 1) * 0xff) | ((gg >> k & 1) * 0xff00) | ((b >> k & 1) * 0xff0000);
        }
      }
      const txt = this.txt;
      for (let row = 0; row < 25; row++) {
        for (let col = 0; col < 40; col++) {
          const ch = txt[row * 40 + col];
          if (ch === 0 || ch === 0x20) continue;
          for (let y = 0; y < 8; y++) {
            const bits = font[ch * 8 + y];
            if (!bits) continue;
            let p = (row * 8 + y) * 640 + col * 16;
            for (let x = 0; x < 8; x++, p += 2) {
              if (bits >> (7 - x) & 1) { px[p] = 0xffffffff; px[p + 1] = 0xffffffff; }
            }
          }
        }
      }
    }
    // draw the screen into 640 x 400 (each graphics line twice); font16: 256 x 16 rows of 16 bits, bit 15 = left
    render400(px, font16) {
      const B = this.gram[0], R = this.gram[1], G = this.gram[2];
      for (let y = 0; y < 200; y++) {
        let o = y * 1280;
        for (let a = y * 80, e = a + 80; a < e; a++) {
          const b = B[a], r = R[a], gg = G[a];
          if ((b | r | gg) === 0) { for (let k = 0; k < 8; k++) px[o++] = 0xff000000; continue; }
          for (let k = 0; k < 8; k++) {
            px[o++] = 0xff000000 | ((r >> k & 1) * 0xff) | ((gg >> k & 1) * 0xff00) | ((b >> k & 1) * 0xff0000);
          }
        }
        px.copyWithin(y * 1280 + 640, y * 1280, y * 1280 + 640);
      }
      const txt = this.txt;
      for (let row = 0; row < 25; row++) {
        for (let col = 0; col < 40; col++) {
          const ch = txt[row * 40 + col];
          if (ch === 0 || ch === 0x20) continue;
          for (let y = 0; y < 16; y++) {
            const bits = font16[ch * 16 + y];
            if (!bits) continue;
            const p = (row * 16 + y) * 640 + col * 16;
            for (let x = 0; x < 16; x++) if (bits >> (15 - x) & 1) px[p + x] = 0xffffffff;
          }
        }
      }
    }
  }
  MZ2000.TICK = TICK; MZ2000.CPU_HZ = CPU_HZ;
  g.MZ2000 = MZ2000;
  if (typeof module !== 'undefined' && module.exports) module.exports = { MZ2000 };
})(typeof globalThis !== 'undefined' ? globalThis : this);
