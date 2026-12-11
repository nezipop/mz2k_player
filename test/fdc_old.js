// fdc.js -- the MZ-2000 floppy controller (MB8876), as little as the game needs.  A port of the Python model fdc.py.
//   The data lines are inverted: every value the CPU writes or reads is inverted here.
//   D88 track = cylinder * 2 + side (the side is inverted: side ^ 1).
//   ports: D8h command / status, D9h track, DAh sector, DBh data, DCh drive and motor, DDh side
(function (g) {
  'use strict';
  class FDC {
    constructor(d88) {
      this.d = new Uint8Array(d88);              // a copy: the game writes its saves into it
      const dv = new DataView(this.d.buffer);
      this.offs = [];
      for (let i = 0; i < 164; i++) this.offs.push(dv.getUint32(0x20 + 4 * i, true));
      this.cyl = 0; this.trackReg = 0; this.sector = 1; this.data = 0;
      this.side = 0; this.motor = 0; this.status = 0;
      this.buf = null; this.pos = 0; this.multi = false;
      this.reads = 0; this.writes = 0;
      this.wp = false; this.notReady = false;
      this.wbuf = null; this.wpos = 0; this.wsec = -1;
      this.onwrite = null;                       // called after a sector was written (cyl, side, sector)
    }
    sectorPos(cyl, side, sec) {
      const t = cyl * 2 + (side ^ 1), o = this.offs[t];
      if (!o) return -1;
      const n = this.d[o + 4] | (this.d[o + 5] << 8);
      for (let k = 0; k < n; k++) {
        const p = o + k * 272;
        if (this.d[p + 2] === sec) return p + 16;
      }
      return -1;
    }
    // one record (256 bytes) as the program sees it; rec = the record number of the MZ disk format
    record(rec) {
      const p = this.sectorPos(rec >> 5, ((rec >> 4) & 1), (rec & 15) + 1);
      const out = new Uint8Array(256);
      if (p >= 0) for (let i = 0; i < 256; i++) out[i] = ~this.d[p + i] & 0xff;
      return out;
    }
    out(port, v) {
      v = ~v & 0xff;
      if (port === 0xD8) {
        const cmd = v & 0xF0;
        if (cmd === 0x00) { this.cyl = 0; this.trackReg = 0; this.status = 0x04; }
        else if (cmd === 0x10) {
          this.cyl = this.data; this.trackReg = this.data;
          this.status = (this.cyl === 0 ? 0x04 : 0) | (this.wp ? 0x40 : 0);
        } else if (cmd === 0xA0 || cmd === 0xB0) {
          const p = this.sectorPos(this.cyl, this.side, this.sector);
          if (this.wp) { this.status = 0x40; this.wbuf = null; }
          else if (p < 0) { this.status = 0x10; this.wbuf = null; }
          else { this.wbuf = new Uint8Array(256); this.wpos = 0; this.wsec = p; this.status = 0x03; }
        } else if (cmd === 0x80 || cmd === 0x90) {
          this.multi = cmd === 0x90;
          this.load();
        } else if (cmd === 0xD0) { this.status = 0; this.buf = null; }
        else throw new Error('FDC command ' + v.toString(16) + ' unsupported');
      } else if (port === 0xD9) this.trackReg = v;
      else if (port === 0xDA) this.sector = v;
      else if (port === 0xDB) {
        this.data = v;
        if (this.wbuf) {
          this.wbuf[this.wpos++] = v;
          if (this.wpos === 256) {
            this.d.set(this.wbuf, this.wsec);
            this.writes++; this.wbuf = null; this.status = 0;
            if (this.onwrite) this.onwrite(this.cyl, this.side, this.sector);
          }
        }
      } else if (port === 0xDC) this.motor = ~v & 0x80;
      else if (port === 0xDD) this.side = v & 1;
    }
    load() {
      const p = this.sectorPos(this.cyl, this.side, this.sector);
      if (p < 0) { this.status = 0x10; this.buf = null; }
      else { this.buf = this.d.subarray(p, p + 256); this.pos = 0; this.status = 0x03; this.reads++; }
    }
    inp(port) {
      if (port === 0xD8) return ~(this.status | (this.notReady ? 0x80 : 0)) & 0xff;
      if (port === 0xDB) {
        if (this.buf && this.pos < 256) {
          const b = this.buf[this.pos++];
          if (this.pos >= 256) {
            if (this.multi) {
              this.sector++;
              this.load();
              if (this.status === 0x10) this.status = 0x01;
            } else this.status = 0;
          }
          return ~b & 0xff;
        }
        return 0xff;
      }
      return 0xff;
    }
  }
  g.FDC = FDC;
  if (typeof module !== 'undefined' && module.exports) module.exports = { FDC };
})(typeof globalThis !== 'undefined' ? globalThis : this);
