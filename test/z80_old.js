// z80.js -- Z80 core with T-state counting.  A port of the Python model z80t.py (same instructions, same timing).
//   mem: { rd(a), wr(a,v) }   io: { inp(port), outp(port,v) }   s.t = T states since power on
(function (g) {
  'use strict';
  function par(v) { v ^= v >> 4; v ^= v >> 2; v ^= v >> 1; return v & 1 ? 0 : 4; }
  const SZP = new Uint8Array(256);
  for (let i = 0; i < 256; i++) SZP[i] = (i & 0x80) | (i === 0 ? 0x40 : 0) | par(i);

  class Z80 {
    constructor(mem, io) {
      this.m = mem; this.io = io;
      this.a = this.f = this.b = this.c = this.d = this.e = this.h = this.l = 0;
      this.a_ = this.f_ = this.b_ = this.c_ = this.d_ = this.e_ = this.h_ = this.l_ = 0;
      this.ix = this.iy = 0; this.sp = 0; this.pc = 0; this.t = 0; this.halted = false;
    }
    rb(a) { return this.m.rd(a & 0xffff); }
    wb(a, v) { this.m.wr(a & 0xffff, v & 0xff); }
    rw(a) { return this.rb(a) | (this.rb(a + 1) << 8); }
    ww(a, v) { this.wb(a, v); this.wb(a + 1, v >> 8); }
    fetch() { const v = this.m.rd(this.pc); this.pc = (this.pc + 1) & 0xffff; return v; }
    fw() { const lo = this.fetch(); return lo | (this.fetch() << 8); }
    fd() { const d = this.fetch(); return d > 127 ? d - 256 : d; }
    push(v) { this.sp = (this.sp - 2) & 0xffff; this.ww(this.sp, v); }
    pop() { const v = this.rw(this.sp); this.sp = (this.sp + 2) & 0xffff; return v; }
    get hl() { return (this.h << 8) | this.l; }
    set hl(v) { this.h = (v >> 8) & 0xff; this.l = v & 0xff; }
    get de() { return (this.d << 8) | this.e; }
    set de(v) { this.d = (v >> 8) & 0xff; this.e = v & 0xff; }
    get bc() { return (this.b << 8) | this.c; }
    set bc(v) { this.b = (v >> 8) & 0xff; this.c = v & 0xff; }
    add8(a, b, c) {
      const r = a + b + c, rr = r & 0xff;
      this.f = (rr & 0x80) | (rr === 0 ? 0x40 : 0) | ((a ^ b ^ rr) & 0x10) | (((a ^ ~b) & (a ^ rr) & 0x80) ? 4 : 0) | (r > 0xff ? 1 : 0);
      return rr;
    }
    sub8(a, b, c) {
      const r = a - b - c, rr = r & 0xff;
      this.f = (rr & 0x80) | (rr === 0 ? 0x40 : 0) | ((a ^ b ^ rr) & 0x10) | (((a ^ b) & (a ^ rr) & 0x80) ? 4 : 0) | 2 | (r < 0 ? 1 : 0);
      return rr;
    }
    // px: 0 = HL, 1 = IX, 2 = IY
    addr(px, d) {
      if (px === 1) return (this.ix + d) & 0xffff;
      if (px === 2) return (this.iy + d) & 0xffff;
      return (this.h << 8) | this.l;
    }
    getr(i, px, d) {
      switch (i) {
        case 0: return this.b;
        case 1: return this.c;
        case 2: return this.d;
        case 3: return this.e;
        case 4: return px === 1 ? this.ix >> 8 : px === 2 ? this.iy >> 8 : this.h;
        case 5: return px === 1 ? this.ix & 0xff : px === 2 ? this.iy & 0xff : this.l;
        case 6: return this.rb(this.addr(px, d));
        default: return this.a;
      }
    }
    setr(i, v, px, d) {
      v &= 0xff;
      switch (i) {
        case 0: this.b = v; break;
        case 1: this.c = v; break;
        case 2: this.d = v; break;
        case 3: this.e = v; break;
        case 4:
          if (px === 1) this.ix = (this.ix & 0xff) | (v << 8);
          else if (px === 2) this.iy = (this.iy & 0xff) | (v << 8);
          else this.h = v;
          break;
        case 5:
          if (px === 1) this.ix = (this.ix & 0xff00) | v;
          else if (px === 2) this.iy = (this.iy & 0xff00) | v;
          else this.l = v;
          break;
        case 6: this.wb(this.addr(px, d), v); break;
        default: this.a = v;
      }
    }
    getrp(i, px) {
      if (i === 0) return (this.b << 8) | this.c;
      if (i === 1) return (this.d << 8) | this.e;
      if (i === 2) return px === 1 ? this.ix : px === 2 ? this.iy : (this.h << 8) | this.l;
      return this.sp;
    }
    setrp(i, v, px) {
      v &= 0xffff;
      if (i === 0) { this.b = v >> 8; this.c = v & 0xff; }
      else if (i === 1) { this.d = v >> 8; this.e = v & 0xff; }
      else if (i === 2) {
        if (px === 1) this.ix = v; else if (px === 2) this.iy = v; else { this.h = v >> 8; this.l = v & 0xff; }
      } else this.sp = v;
    }
    cond(i) {
      const f = this.f;
      switch (i) {
        case 0: return !(f & 0x40);
        case 1: return !!(f & 0x40);
        case 2: return !(f & 1);
        case 3: return !!(f & 1);
        case 4: return !(f & 4);
        case 5: return !!(f & 4);
        case 6: return !(f & 0x80);
        default: return !!(f & 0x80);
      }
    }
    alu(op, v) {
      const a = this.a;
      switch (op) {
        case 0: this.a = this.add8(a, v, 0); break;
        case 1: this.a = this.add8(a, v, this.f & 1); break;
        case 2: this.a = this.sub8(a, v, 0); break;
        case 3: this.a = this.sub8(a, v, this.f & 1); break;
        case 4: this.a = a & v; this.f = SZP[this.a] | 0x10; break;
        case 5: this.a = a ^ v; this.f = SZP[this.a]; break;
        case 6: this.a = a | v; this.f = SZP[this.a]; break;
        default: this.sub8(a, v, 0);
      }
    }
    step() {
      let op = this.fetch(), px = 0;
      if (op === 0xDD || op === 0xFD) {
        px = op === 0xDD ? 1 : 2; op = this.fetch(); this.t += 4;
        if (op === 0xCB) return this.cbx(px);
      }
      if (op === 0xCB) return this.cb();
      if (op === 0xED) return this.ed();
      const x = op >> 6, y = (op >> 3) & 7, z = op & 7;
      if (x === 1) {
        if (op === 0x76) { this.halted = true; this.t += 4; return; }
        if (y === 6 || z === 6) {
          let d = 0;
          if (px) { d = this.fd(); this.t += 8; }
          if (y === 6) this.setr(6, this.getr(z, 0, 0), px, d);
          else this.setr(y, this.getr(6, px, d), 0, 0);
          this.t += 7; return;
        }
        this.setr(y, this.getr(z, px, 0), px, 0); this.t += 4; return;
      }
      if (x === 2) {
        let d = 0;
        if (z === 6) {
          if (px) { d = this.fd(); this.t += 8; }
          this.t += 3;
        }
        this.alu(y, this.getr(z, px, d)); this.t += 4; return;
      }
      if (x === 0) {
        if (z === 0) {
          if (y === 0) { this.t += 4; return; }
          if (y === 1) {
            let v = this.a; this.a = this.a_; this.a_ = v; v = this.f; this.f = this.f_; this.f_ = v; this.t += 4; return;
          }
          if (y === 2) {
            const e = this.fd();
            this.b = (this.b - 1) & 0xff;
            if (this.b) { this.pc = (this.pc + e) & 0xffff; this.t += 13; } else this.t += 8;
            return;
          }
          const e = this.fd();
          if (y === 3 || this.cond(y - 4)) { this.pc = (this.pc + e) & 0xffff; this.t += 12; } else this.t += 7;
          return;
        }
        if (z === 1) {
          const p = y >> 1;
          if ((y & 1) === 0) { this.setrp(p, this.fw(), px); this.t += 10; return; }
          const a = this.getrp(2, px), b = this.getrp(p, px), r = a + b;
          this.f = (this.f & 0xc4) | (r > 0xffff ? 1 : 0) | (((a ^ b ^ r) >> 8) & 0x10);
          this.setrp(2, r, px); this.t += 11; return;
        }
        if (z === 2) {
          switch (y) {
            case 0: this.wb(this.bc, this.a); this.t += 7; break;
            case 1: this.a = this.rb(this.bc); this.t += 7; break;
            case 2: this.wb(this.de, this.a); this.t += 7; break;
            case 3: this.a = this.rb(this.de); this.t += 7; break;
            case 4: this.ww(this.fw(), this.getrp(2, px)); this.t += 16; break;
            case 5: this.setrp(2, this.rw(this.fw()), px); this.t += 16; break;
            case 6: this.wb(this.fw(), this.a); this.t += 13; break;
            default: this.a = this.rb(this.fw()); this.t += 13;
          }
          return;
        }
        if (z === 3) {
          const p = y >> 1;
          this.setrp(p, this.getrp(p, px) + ((y & 1) === 0 ? 1 : -1), px); this.t += 6; return;
        }
        if (z === 4 || z === 5) {
          let d = 0;
          if (y === 6) {
            if (px) { d = this.fd(); this.t += 8; }
            this.t += 7;
          }
          const v = this.getr(y, px, d), c = this.f & 1;
          const r = z === 4 ? this.add8(v, 1, 0) : this.sub8(v, 1, 0);
          this.f = (this.f & 0xfe) | c;
          this.setr(y, r, px, d); this.t += 4; return;
        }
        if (z === 6) {
          let d = 0;
          if (y === 6 && px) { d = this.fd(); this.t += 5; }
          const n = this.fetch(); this.setr(y, n, px, d); this.t += (y === 6 ? 10 : 7); return;
        }
        // z === 7
        const a = this.a; let c = this.f & 1, n;
        switch (y) {
          case 0: c = a >> 7; this.a = ((a << 1) | c) & 0xff; break;
          case 1: c = a & 1; this.a = (a >> 1) | (c << 7); break;
          case 2: n = a >> 7; this.a = ((a << 1) | c) & 0xff; c = n; break;
          case 3: n = a & 1; this.a = (a >> 1) | (c << 7); c = n; break;
          case 4: throw new Error('DAA');
          case 5: this.a = a ^ 0xff; this.f |= 0x12; this.t += 4; return;
          case 6: this.f = (this.f & 0xc4) | 1; this.t += 4; return;
          default: this.f = (this.f & 0xc4) | ((this.f & 1) ^ 1); this.t += 4; return;
        }
        this.f = (this.f & 0xc4) | c; this.t += 4; return;
      }
      // x === 3
      if (z === 0) {
        if (this.cond(y)) { this.pc = this.pop(); this.t += 11; } else this.t += 5;
        return;
      }
      if (z === 1) {
        if ((y & 1) === 0) {
          const p = y >> 1, v = this.pop();
          if (p === 3) { this.a = v >> 8; this.f = v & 0xff; } else this.setrp(p, v, px);
          this.t += 10; return;
        }
        if (y === 1) { this.pc = this.pop(); this.t += 10; return; }
        if (y === 3) {
          let v;
          v = this.b; this.b = this.b_; this.b_ = v; v = this.c; this.c = this.c_; this.c_ = v;
          v = this.d; this.d = this.d_; this.d_ = v; v = this.e; this.e = this.e_; this.e_ = v;
          v = this.h; this.h = this.h_; this.h_ = v; v = this.l; this.l = this.l_; this.l_ = v;
          this.t += 4; return;
        }
        if (y === 5) { this.pc = this.getrp(2, px); this.t += 4; return; }
        this.sp = this.getrp(2, px); this.t += 6; return;
      }
      if (z === 2) {
        const a = this.fw();
        if (this.cond(y)) this.pc = a;
        this.t += 10; return;
      }
      if (z === 3) {
        if (y === 0) { this.pc = this.fw(); this.t += 10; return; }
        if (y === 2) { const n = this.fetch(); this.io.outp(n, this.a); this.t += 11; return; }
        if (y === 3) { const n = this.fetch(); this.a = this.io.inp(n) & 0xff; this.t += 11; return; }
        if (y === 4) {
          const v = this.rw(this.sp); this.ww(this.sp, this.getrp(2, px)); this.setrp(2, v, px); this.t += 19; return;
        }
        if (y === 5) {
          let v = this.d; this.d = this.h; this.h = v; v = this.e; this.e = this.l; this.l = v; this.t += 4; return;
        }
        this.t += 4; return;   // DI / EI
      }
      if (z === 4) {
        const a = this.fw();
        if (this.cond(y)) { this.push(this.pc); this.pc = a; this.t += 17; } else this.t += 10;
        return;
      }
      if (z === 5) {
        if ((y & 1) === 0) {
          const p = y >> 1;
          this.push(p === 3 ? (this.a << 8) | this.f : this.getrp(p, px)); this.t += 11; return;
        }
        if (y === 1) { const a = this.fw(); this.push(this.pc); this.pc = a; this.t += 17; return; }
        throw new Error('bad op ' + op.toString(16));
      }
      if (z === 6) { this.alu(y, this.fetch()); this.t += 7; return; }
      this.push(this.pc); this.pc = y * 8; this.t += 11;
    }
    rot(y, v) {
      let c = this.f & 1, r, n;
      switch (y) {
        case 0: c = v >> 7; r = ((v << 1) | c) & 0xff; break;
        case 1: c = v & 1; r = (v >> 1) | (c << 7); break;
        case 2: n = v >> 7; r = ((v << 1) | c) & 0xff; c = n; break;
        case 3: n = v & 1; r = (v >> 1) | (c << 7); c = n; break;
        case 4: c = v >> 7; r = (v << 1) & 0xff; break;
        case 5: c = v & 1; r = (v >> 1) | (v & 0x80); break;
        case 6: c = v >> 7; r = ((v << 1) | 1) & 0xff; break;
        default: c = v & 1; r = v >> 1;
      }
      this.f = SZP[r] | c; return r;
    }
    cb() {
      const op = this.fetch(), x = op >> 6, y = (op >> 3) & 7, z = op & 7;
      const v = this.getr(z, 0, 0); this.t += 8 + (z === 6 ? 7 : 0);
      if (x === 0) this.setr(z, this.rot(y, v), 0, 0);
      else if (x === 1) { this.f = (this.f & 1) | 0x10 | ((v >> y) & 1 ? 0 : 0x44); this.t -= (z === 6 ? 3 : 0); }
      else if (x === 2) this.setr(z, v & ~(1 << y), 0, 0);
      else this.setr(z, v | (1 << y), 0, 0);
    }
    cbx(px) {
      const d = this.fd(), op = this.fetch();
      const x = op >> 6, y = (op >> 3) & 7, a = this.addr(px, d), v = this.rb(a); this.t += 19;
      if (x === 0) this.wb(a, this.rot(y, v));
      else if (x === 1) { this.f = (this.f & 1) | 0x10 | ((v >> y) & 1 ? 0 : 0x44); this.t -= 3; }
      else if (x === 2) this.wb(a, v & ~(1 << y));
      else this.wb(a, v | (1 << y));
    }
    ed() {
      const op = this.fetch(), x = op >> 6, y = (op >> 3) & 7, z = op & 7;
      if (x === 1) {
        if (z === 0) {
          const v = this.io.inp(this.c) & 0xff; this.f = (this.f & 1) | SZP[v];
          if (y !== 6) this.setr(y, v, 0, 0);
          this.t += 12; return;
        }
        if (z === 1) { this.io.outp(this.c, y !== 6 ? this.getr(y, 0, 0) : 0); this.t += 12; return; }
        if (z === 2) {
          const p = y >> 1, a = this.hl, b = this.getrp(p, 0), c = this.f & 1;
          let r, rr;
          if ((y & 1) === 0) {
            r = a - b - c; rr = r & 0xffff;
            this.f = ((rr >> 8) & 0x80) | (rr === 0 ? 0x40 : 0) | (((a ^ b) & (a ^ rr) & 0x8000) ? 4 : 0) | 2 | (r < 0 ? 1 : 0);
          } else {
            r = a + b + c; rr = r & 0xffff;
            this.f = ((rr >> 8) & 0x80) | (rr === 0 ? 0x40 : 0) | (((a ^ ~b) & (a ^ rr) & 0x8000) ? 4 : 0) | (r > 0xffff ? 1 : 0);
          }
          this.hl = rr; this.t += 15; return;
        }
        if (z === 3) {
          const p = y >> 1, a = this.fw();
          if ((y & 1) === 0) this.ww(a, this.getrp(p, 0)); else this.setrp(p, this.rw(a), 0);
          this.t += 20; return;
        }
        if (z === 4) { this.a = this.sub8(0, this.a, 0); this.t += 8; return; }
        if (z === 6) { this.t += 8; return; }
        throw new Error('ED ' + op.toString(16));
      }
      if (op === 0xA2) {   // INI
        this.wb(this.hl, this.io.inp(this.c)); this.hl = this.hl + 1; this.b = (this.b - 1) & 0xff;
        this.f = (this.f & 0xbf) | 2 | (this.b === 0 ? 0x40 : 0); this.t += 16; return;
      }
      if (op === 0xA0 || op === 0xB0) {
        for (;;) {
          this.wb(this.de, this.rb(this.hl)); this.hl = this.hl + 1; this.de = this.de + 1; this.bc = this.bc - 1;
          const bc = this.bc;
          this.f = (this.f & 0xc1) | (bc ? 4 : 0);
          if (op === 0xA0 || bc === 0) { this.t += 16; return; }
          this.t += 21;
        }
      }
      throw new Error('ED ' + op.toString(16));
    }
  }
  g.Z80 = Z80;
  if (typeof module !== 'undefined' && module.exports) module.exports = { Z80 };
})(typeof globalThis !== 'undefined' ? globalThis : this);
