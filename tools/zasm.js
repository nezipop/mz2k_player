// zasm.js -- a small Z80 assembler in plain JavaScript, so that the player's own Z80 programs (the clean-room monitor in
//   monitor/) can be assembled anywhere node runs, the CI included (z80as lives only in the private library).  It takes
//   the source the way z80as (the library's fixed one) takes 2K BASIC's, and gives the same bytes: tools/zasm_test.js
//   assembles basic2k/src with both and compares.
//
//   node tools/zasm.js [-D NAME=value ...] [-o out.bin] [-l out.lst] source.asm
//   require('./zasm.js').assemble(path, { defines: { NAME: value }, files: { 'name.inc': text } })   (files: INCLUDEs
//       given as text instead of read from the disk) -> { bytes (Uint8Array, from the lowest address
//       written to the highest), start, end, symbols (Map name -> value), list (lines) }
//
//   The source: one statement a line; `;` starts a comment.  A name at the start of the line (with or without `:`) is a
//   label.  Directives: ORG, EQU, DB/DEFB/DEFM, DW/DEFW, DS/DEFS (filled with 0, or the second value), INCLUDE "file",
//   IF / ELSE / ENDIF (nested), END.  Numbers: 12, 0FFH, 0x12, $12, 1010B, 'c'; `$` alone is this line's address.
//   Operators (low to high): |  ^  &  << >>  + -  * / %  and unary - + ~ ( ).  The word operators (AND, OR, MOD, HIGH ...)
//   are refused: z80as reads `ADD A,X AND 0FFH` as ADD A,X then AND 0FFH (2K COLOR BASIC has two such lines).  Every documented Z80
//   instruction, with (IX+d) / (IY+d); no undocumented ones.  Errors stop the assembly with file:line.
'use strict';
const fs = require('fs'), path = require('path');

const R8 = { B: 0, C: 1, D: 2, E: 3, H: 4, L: 5, A: 7 };
const RP = { BC: 0, DE: 1, HL: 2, SP: 3 };
const RP2 = { BC: 0, DE: 1, HL: 2, AF: 3 };
const CC = { NZ: 0, Z: 1, NC: 2, C: 3, PO: 4, PE: 5, P: 6, M: 7 };
const ALU = { ADD: 0, ADC: 1, SUB: 2, SBC: 3, AND: 4, XOR: 5, OR: 6, CP: 7 };
const ROT = { RLC: 0, RRC: 1, RL: 2, RR: 3, SLA: 4, SRA: 5, SRL: 7 };
const BITOP = { BIT: 0x40, RES: 0x80, SET: 0xC0 };
const ED1 = { NEG: 0x44, RETN: 0x45, RETI: 0x4D, RRD: 0x67, RLD: 0x6F, LDI: 0xA0, CPI: 0xA1, INI: 0xA2, OUTI: 0xA3,
  LDD: 0xA8, CPD: 0xA9, IND: 0xAA, OUTD: 0xAB, LDIR: 0xB0, CPIR: 0xB1, INIR: 0xB2, OTIR: 0xB3, LDDR: 0xB8, CPDR: 0xB9,
  INDR: 0xBA, OTDR: 0xBB };
const ONE = { NOP: 0x00, RLCA: 0x07, RRCA: 0x0F, RLA: 0x17, RRA: 0x1F, DAA: 0x27, CPL: 0x2F, SCF: 0x37, CCF: 0x3F,
  HALT: 0x76, EXX: 0xD9, DI: 0xF3, EI: 0xFB };

class AsmError extends Error {}

// ---- expressions ----
function tokenize(s) {
  const t = []; let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === ' ' || c === '\t') { i++; continue; }
    if (c === "'") {
      const j = s.indexOf("'", i + 1); if (j < 0) throw new AsmError('unclosed quote: ' + s);
      const str = s.slice(i + 1, j); if (str.length !== 1) throw new AsmError('a character constant must be one character: ' + s);
      t.push({ n: str.charCodeAt(0) & 255 }); i = j + 1; continue;
    }
    if (s.startsWith('<<', i) || s.startsWith('>>', i)) { t.push({ o: s.substr(i, 2) }); i += 2; continue; }
    if ('+-*/%&|^~()'.includes(c)) { t.push({ o: c }); i++; continue; }
    const m = /^(\$[0-9A-Fa-f]+|0[xX][0-9A-Fa-f]+|[0-9][0-9A-Fa-f]*[Hh]|[01]+[Bb](?![0-9A-Fa-fHh])|[0-9]+|\$|[A-Za-z_.@?][A-Za-z0-9_.@?$]*)/.exec(s.slice(i));
    if (!m) throw new AsmError('cannot read the expression: ' + s);
    const w = m[0]; i += w.length;
    if (w === '$') t.push({ here: true });
    else if (w[0] === '$') t.push({ n: parseInt(w.slice(1), 16) });
    else if (/^0[xX]/.test(w)) t.push({ n: parseInt(w.slice(2), 16) });
    else if (/^[0-9].*[Hh]$/.test(w)) t.push({ n: parseInt(w.slice(0, -1), 16) });
    else if (/^[01]+[Bb]$/.test(w)) t.push({ n: parseInt(w.slice(0, -1), 2) });
    else if (/^[0-9]+$/.test(w)) t.push({ n: parseInt(w, 10) });
    else if (/^(HIGH|LOW|MOD|AND|OR|XOR|SHL|SHR|NOT)$/i.test(w)) throw new AsmError('write ' + w.toUpperCase() + ' as a sign (& | ^ ~ << >> %): z80as reads "X ' + w.toUpperCase() + ' Y" as two statements: ' + s);
    else t.push({ id: w });
  }
  return t;
}
const BIN = [['|'], ['^'], ['&'], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
function evaluate(s, ctx) {
  const t = tokenize(s); let p = 0, undef = false;
  const level = k => {
    if (k === BIN.length) return unary();
    let v = level(k + 1);
    while (p < t.length && t[p].o && BIN[k].includes(t[p].o)) {
      const o = t[p++].o, w = level(k + 1);
      switch (o) {
        case '|': v |= w; break;
        case '^': v ^= w; break;
        case '&': v &= w; break;
        case '<<': v <<= w; break;
        case '>>': v >>>= w; break;
        case '+': v += w; break;
        case '-': v -= w; break;
        case '*': v = Math.imul(v, w); break;
        case '/': if (!w) { if (undef) { v = 0; break; } throw new AsmError('division by 0: ' + s); } v = Math.trunc(v / w); break;
        default: if (!w) { if (undef) { v = 0; break; } throw new AsmError('division by 0: ' + s); } v %= w;
      }
    }
    return v;
  };
  const unary = () => {
    const x = t[p++]; if (!x) throw new AsmError('the expression ends too early: ' + s);
    if (x.o === '-') return -unary();
    if (x.o === '+') return unary();
    if (x.o === '~') return ~unary();
    if (x.o === '(') { const v = level(0); if (!t[p] || t[p].o !== ')') throw new AsmError('missing ): ' + s); p++; return v; }
    if (x.n !== undefined) return x.n;
    if (x.here) return ctx.pc;
    if (x.id) {
      const v = ctx.sym.get(x.id);
      if (v === undefined) { if (ctx.final) throw new AsmError('not defined: ' + x.id); undef = true; return 0; }
      return v;
    }
    throw new AsmError('cannot read the expression: ' + s);
  };
  const v = level(0);
  if (p !== t.length) throw new AsmError('cannot read the expression: ' + s);
  return { v, undef };
}

// split operands at commas outside quotes and parentheses
function splitArgs(s) {
  const out = []; let depth = 0, q = false, cur = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { cur += c; if (c === q) q = false; continue; }
    if (c === "'" || c === '"') {
      // AF' is a register, not a quote
      if (c === "'" && /AF$/i.test(cur.trim())) { cur += c; continue; }
      q = c; cur += c; continue;
    }
    if (c === '(') depth++; else if (c === ')') depth--;
    if (c === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
    cur += c;
  }
  if (cur.trim() !== '' || out.length) out.push(cur.trim());
  return out;
}
// strip a comment (a `;` outside quotes)
function stripComment(s) {
  let q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === q) q = false; continue; }
    if (c === '"') q = c;
    else if (c === "'" && !/AF$/i.test(s.slice(0, i))) q = c;
    else if (c === ';') return s.slice(0, i);
  }
  return s;
}
// is the whole operand in one pair of parentheses?
function outerParens(s) {
  if (s[0] !== '(' || s[s.length - 1] !== ')') return false;
  let d = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') d++; else if (s[i] === ')') { d--; if (d === 0 && i < s.length - 1) return false; }
  }
  return true;
}

// ---- operands: { k: kind, ... } ----
//   r (8-bit register: r index), i (I), rr (R), rp (BC DE HL SP AF IX IY), ind (one of (BC) (DE) (HL) (SP) (C)),
//   idx ((IX+d): pre, d), mem ((nn)), imm (n), cc names are taken by the instruction itself
function operand(s) {
  const u = s.toUpperCase().replace(/\s+/g, '');
  if (u in R8) return { k: 'r', r: R8[u], name: u };
  if (u === 'I' || u === 'R') return { k: u, name: u };
  if (u === "AF'") return { k: "af'", name: u };
  if (u in RP || u === 'AF' || u === 'IX' || u === 'IY') return { k: 'rp', name: u };
  if (outerParens(s)) {
    const inner = s.slice(1, -1).trim(), iu = inner.toUpperCase().replace(/\s+/g, '');
    if (['BC', 'DE', 'HL', 'SP', 'C'].includes(iu)) return { k: 'ind', name: iu };
    const m = /^(IX|IY)\s*(([+-]).*)?$/i.exec(inner);
    if (m) return { k: 'idx', pre: m[1].toUpperCase() === 'IX' ? 0xDD : 0xFD, dexpr: m[2] ? m[2] : '0', name: m[1].toUpperCase() };
    return { k: 'mem', expr: inner };
  }
  return { k: 'imm', expr: s };
}

// ---- the assembler ----
function assemble(file, opt) {
  opt = opt || {};
  const sym = new Map(Object.entries(opt.defines || {}));
  const predefined = new Set(sym.keys());
  // read the source with its INCLUDEs expanded (INCLUDE is read at the point it is met, also inside a false IF: it
  //   has no effect then, but the file must exist -- as z80as)
  const lines = [];
  const read = (f, from) => {
    let text;
    const given = opt.files && opt.files[path.basename(f)];
    try { text = given !== undefined ? given : fs.readFileSync(f, 'latin1'); } catch (e) { throw new AsmError((from || '') + 'cannot read ' + f); }
    text.split(/\r?\n/).forEach((l, i) => {
      const inc = /^\s*INCLUDE\s+"([^"]+)"/i.exec(stripComment(l)) || /^\s*INCLUDE\s+(\S+)/i.exec(stripComment(l));
      if (inc) { lines.push({ f, n: i + 1, text: '', include: true }); read(path.resolve(path.dirname(f), inc[1]), f + ':' + (i + 1) + ': '); return; }
      lines.push({ f, n: i + 1, text: l });
    });
  };
  read(path.resolve(file));

  let out, lo, hi, list;
  // passes until the labels stop moving, then the final one (which reports what is not defined or out of range)
  const runPass = final => {
    out = new Map(); lo = Infinity; hi = -1; list = [];
    const ctx = { pc: 0, sym, final };
    const defined = new Set();
    const cond = [];        // stack of { on, done }
    const active = () => cond.every(c => c.on);
    let ended = false;
    for (const L of lines) {
      if (ended || L.include) continue;
      const where = L.f + ':' + L.n + ': ';
      try {
        let s = stripComment(L.text).replace(/\s+$/, '');
        if (!s.trim()) continue;
        let label = null;
        const lm = /^([A-Za-z_.@?][A-Za-z0-9_.@?$]*):?(?=\s|$)/.exec(s) || /^([A-Za-z_.@?][A-Za-z0-9_.@?$]*):/.exec(s);
        if (lm && !/^\s/.test(s)) { label = lm[1]; s = s.slice(lm[0].length); }
        s = s.trim();
        const sm = /^(\S+)\s*(.*)$/.exec(s) || [null, '', ''];
        const op = sm[1].toUpperCase(), rest = sm[2].trim();
        // conditionals work also when not active
        if (op === 'IF') { const on = active() ? !!evaluate(rest, Object.assign({}, ctx, { final: true })).v : false; cond.push({ on, done: on }); continue; }
        if (op === 'ELSE') { const c = cond[cond.length - 1]; if (!c) throw new AsmError('ELSE without IF'); c.on = !c.done && cond.slice(0, -1).every(x => x.on); c.done = true; continue; }
        if (op === 'ENDIF') { if (!cond.pop()) throw new AsmError('ENDIF without IF'); continue; }
        if (!active()) continue;
        if (op === 'EQU' || op === '=' || op === 'DEFL') {
          if (!label) throw new AsmError('EQU without a name');
          const v = evaluate(rest, ctx).v & 0xffff;
          if (final && defined.has(label) && op === 'EQU') throw new AsmError('defined twice: ' + label);
          defined.add(label); sym.set(label, v);
          list.push({ L, pc: null, bytes: [], equ: v });
          continue;
        }
        if (label) {
          if (defined.has(label) && !predefined.has(label)) throw new AsmError('defined twice: ' + label);
          defined.add(label); sym.set(label, ctx.pc);
        }
        if (!op) { list.push({ L, pc: ctx.pc, bytes: [] }); continue; }
        if (op === 'END') { ended = true; continue; }
        if (op === 'ORG') { ctx.pc = evaluate(rest, ctx).v & 0xffff; list.push({ L, pc: ctx.pc, bytes: [] }); continue; }
        const bytes = encode(op, rest, ctx);
        const at = ctx.pc;
        for (let i = 0; i < bytes.length; i++) {
          const a = (at + i) & 0xffff;
          if (final && out.has(a)) throw new AsmError('address ' + a.toString(16).toUpperCase() + 'h written twice');
          out.set(a, bytes[i] & 255);
          if (a < lo) lo = a; if (a > hi) hi = a;
        }
        list.push({ L, pc: at, bytes });
        ctx.pc = (at + bytes.length) & 0xffff;
      } catch (e) {
        if (e instanceof AsmError) throw new AsmError(where + e.message);
        throw e;
      }
    }
    if (cond.length) throw new AsmError('IF without ENDIF');
    return JSON.stringify([...sym]);
  };
  let sig = null;
  for (let i = 0; i < 20; i++) { const s2 = runPass(false); if (s2 === sig) break; sig = s2; }
  runPass(true);
  if (hi < 0) return { bytes: new Uint8Array(0), start: 0, end: 0, symbols: sym, list };
  const bytes = new Uint8Array(hi - lo + 1);
  for (const [a, v] of out) bytes[a - lo] = v;
  return { bytes, start: lo, end: hi + 1, symbols: sym, list };
}

// one statement -> bytes (an array; values are masked when written)
function encode(op, rest, ctx) {
  const args = rest === '' ? [] : splitArgs(rest);
  const ev = s => evaluate(s, ctx).v;
  const n8 = s => { const v = ev(s); if (ctx.final && (v > 255 || v < -128)) throw new AsmError('out of a byte: ' + s); return v & 255; };
  const n16 = s => { const v = ev(s); return [v & 255, (v >> 8) & 255]; };
  const disp = o => { const v = ev(o.dexpr); if (ctx.final && (v > 127 || v < -128)) throw new AsmError('index out of range: ' + o.dexpr); return v & 255; };
  const bad = () => { throw new AsmError('not an instruction: ' + op + ' ' + rest); };
  const A = args.map(operand);
  const need = k => { if (args.length !== k) bad(); };
  // data
  if (op === 'DB' || op === 'DEFB' || op === 'DEFM') {
    const b = [];
    for (const a of args) {
      if (a.length >= 2 && a[0] === '"' && a[a.length - 1] === '"') { for (const ch of a.slice(1, -1)) b.push(ch.charCodeAt(0) & 255); continue; }
      if (a.length > 3 && a[0] === "'" && a[a.length - 1] === "'" && !/'.'\s*\S/.test(a)) { for (const ch of a.slice(1, -1)) b.push(ch.charCodeAt(0) & 255); continue; }
      b.push(n8(a));
    }
    return b;
  }
  if (op === 'DW' || op === 'DEFW') { const b = []; for (const a of args) b.push(...n16(a)); return b; }
  if (op === 'DS' || op === 'DEFS') {
    const n = ev(args[0]); if (n < 0) throw new AsmError('DS with a negative size: ' + rest + ' (' + n + ')');
    const f = args[1] !== undefined ? n8(args[1]) : 0;
    return new Array(n).fill(f);
  }
  if (op in ONE) { need(0); return [ONE[op]]; }
  if (op in ED1) { need(0); return [0xED, ED1[op]]; }
  const ixp = o => o.name === 'IX' ? [0xDD] : o.name === 'IY' ? [0xFD] : [];
  // r / (HL) / (IX+d) as an 8-bit operand: { pre, r, d }
  const reg8 = o => {
    if (o.k === 'r') return { pre: [], r: o.r, d: [] };
    if (o.k === 'ind' && o.name === 'HL') return { pre: [], r: 6, d: [] };
    if (o.k === 'idx') return { pre: [o.pre], r: 6, d: [disp(o)] };
    return null;
  };
  switch (op) {
    case 'LD': {
      need(2); const [d, s] = A;
      const rd = reg8(d), rs = reg8(s);
      if (rd && rs) { if (rd.r === 6 && rs.r === 6) bad(); if (rd.pre.length && rs.pre.length) bad(); return [...rd.pre, ...rs.pre, 0x40 | rd.r << 3 | rs.r, ...rd.d, ...rs.d]; }
      if (rd && s.k === 'imm') return [...rd.pre, 0x06 | rd.r << 3, ...rd.d, n8(s.expr)];
      if (d.k === 'r' && d.r === 7) {
        if (s.k === 'ind' && s.name === 'BC') return [0x0A];
        if (s.k === 'ind' && s.name === 'DE') return [0x1A];
        if (s.k === 'mem') return [0x3A, ...n16(s.expr)];
        if (s.k === 'I') return [0xED, 0x57];
        if (s.k === 'R') return [0xED, 0x5F];
      }
      if (s.k === 'r' && s.r === 7) {
        if (d.k === 'ind' && d.name === 'BC') return [0x02];
        if (d.k === 'ind' && d.name === 'DE') return [0x12];
        if (d.k === 'mem') return [0x32, ...n16(d.expr)];
        if (d.k === 'I') return [0xED, 0x47];
        if (d.k === 'R') return [0xED, 0x4F];
      }
      if (d.k === 'rp' && d.name !== 'AF') {
        const p = ixp(d), rp = p.length ? 2 : RP[d.name];
        if (s.k === 'imm') return [...p, 0x01 | rp << 4, ...n16(s.expr)];
        if (s.k === 'mem') return rp === 2 ? [...p, 0x2A, ...n16(s.expr)] : [0xED, 0x4B | rp << 4, ...n16(s.expr)];
        if (d.name === 'SP' && s.k === 'rp' && (s.name === 'HL' || s.name === 'IX' || s.name === 'IY')) return [...ixp(s), 0xF9];
      }
      if (d.k === 'mem' && s.k === 'rp' && s.name !== 'AF') {
        const p = ixp(s), rp = p.length ? 2 : RP[s.name];
        return rp === 2 ? [...p, 0x22, ...n16(d.expr)] : [0xED, 0x43 | rp << 4, ...n16(d.expr)];
      }
      bad(); break;
    }
    case 'PUSH': case 'POP': {
      need(1); const o = A[0]; if (o.k !== 'rp' || o.name === 'SP') bad();
      const p = ixp(o), rp = p.length ? 2 : RP2[o.name];
      return [...p, (op === 'PUSH' ? 0xC5 : 0xC1) | rp << 4];
    }
    case 'EX': {
      need(2); const [a, b] = A;
      if (a.name === 'DE' && b.name === 'HL') return [0xEB];
      if (a.name === 'AF' && b.k === "af'") return [0x08];
      if (a.k === 'ind' && a.name === 'SP' && b.k === 'rp' && ['HL', 'IX', 'IY'].includes(b.name)) return [...ixp(b), 0xE3];
      bad(); break;
    }
    case 'ADD': case 'ADC': case 'SUB': case 'SBC': case 'AND': case 'XOR': case 'OR': case 'CP': {
      // 16-bit
      if (args.length === 2 && A[0].k === 'rp') {
        const [d, s] = A;
        if (op === 'ADD' && ['HL', 'IX', 'IY'].includes(d.name)) {
          let rp;
          if (s.k !== 'rp') bad();
          if (s.name === d.name) rp = 2; else if (s.name in RP && s.name !== 'HL') rp = RP[s.name]; else bad();
          return [...ixp(d), 0x09 | rp << 4];
        }
        if ((op === 'ADC' || op === 'SBC') && d.name === 'HL' && s.k === 'rp' && s.name in RP) return [0xED, (op === 'ADC' ? 0x4A : 0x42) | RP[s.name] << 4];
        bad();
      }
      let src;
      if (args.length === 2) { if (!(A[0].k === 'r' && A[0].r === 7)) bad(); src = A[1]; }
      else if (args.length === 1) src = A[0];
      else bad();
      const r = reg8(src), x = ALU[op];
      if (r) return [...r.pre, 0x80 | x << 3 | r.r, ...r.d];
      if (src.k === 'imm') return [0xC6 | x << 3, n8(src.expr)];
      bad(); break;
    }
    case 'INC': case 'DEC': {
      need(1); const o = A[0], r = reg8(o);
      if (r) return [...r.pre, (op === 'INC' ? 0x04 : 0x05) | r.r << 3, ...r.d];
      if (o.k === 'rp' && o.name !== 'AF') { const p = ixp(o), rp = p.length ? 2 : RP[o.name]; return [...p, (op === 'INC' ? 0x03 : 0x0B) | rp << 4]; }
      bad(); break;
    }
    case 'IM': { need(1); const v = ev(args[0]); return [0xED, [0x46, 0x56, 0x5E][v]]; }
    case 'RLC': case 'RRC': case 'RL': case 'RR': case 'SLA': case 'SRA': case 'SRL': {
      need(1); const r = reg8(A[0]); if (!r) bad();
      return r.pre.length ? [r.pre[0], 0xCB, r.d[0], ROT[op] << 3 | 6] : [0xCB, ROT[op] << 3 | r.r];
    }
    case 'BIT': case 'RES': case 'SET': {
      need(2); const b = ev(args[0]); if (b < 0 || b > 7) throw new AsmError('bit number out of range: ' + args[0]);
      const r = reg8(A[1]); if (!r) bad();
      return r.pre.length ? [r.pre[0], 0xCB, r.d[0], BITOP[op] | b << 3 | 6] : [0xCB, BITOP[op] | b << 3 | r.r];
    }
    case 'JP': {
      if (args.length === 1 && A[0].k === 'ind' && A[0].name === 'HL') return [0xE9];
      if (args.length === 1 && A[0].k === 'idx' && ctx && ev(A[0].dexpr) === 0) return [A[0].pre, 0xE9];
      if (args.length === 1) return [0xC3, ...n16(args[0])];
      need(2); const c = CC[args[0].toUpperCase()]; if (c === undefined) bad();
      return [0xC2 | c << 3, ...n16(args[1])];
    }
    case 'CALL': {
      if (args.length === 1) return [0xCD, ...n16(args[0])];
      need(2); const c = CC[args[0].toUpperCase()]; if (c === undefined) bad();
      return [0xC4 | c << 3, ...n16(args[1])];
    }
    case 'RET': {
      if (!args.length) return [0xC9];
      need(1); const c = CC[args[0].toUpperCase()]; if (c === undefined) bad();
      return [0xC0 | c << 3];
    }
    case 'JR': case 'DJNZ': {
      let c = null, tgt;
      if (op === 'JR' && args.length === 2) { c = { NZ: 0, Z: 1, NC: 2, C: 3 }[args[0].toUpperCase()]; if (c === undefined) bad(); tgt = args[1]; }
      else { need(1); tgt = args[0]; }
      const r = evaluate(tgt, ctx), e = r.v - (ctx.pc + 2);
      if (ctx.final && (e < -128 || e > 127)) throw new AsmError('relative jump out of range (' + e + '): ' + tgt);
      return [op === 'DJNZ' ? 0x10 : c === null ? 0x18 : 0x20 | c << 3, r.undef ? 0 : e & 255];
    }
    case 'RST': {
      need(1); const v = ev(args[0]); if (v & ~0x38) throw new AsmError('RST to ' + v); return [0xC7 | v];
    }
    case 'IN': {
      need(2); const [d, s] = A;
      if (d.k === 'r' && d.r === 7 && s.k === 'mem') return [0xDB, n8(s.expr)];
      if (d.k === 'r' && s.k === 'ind' && s.name === 'C') return [0xED, 0x40 | d.r << 3];
      bad(); break;
    }
    case 'OUT': {
      need(2); const [d, s] = A;
      if (d.k === 'mem' && s.k === 'r' && s.r === 7) return [0xD3, n8(d.expr)];
      if (d.k === 'ind' && d.name === 'C' && s.k === 'r') return [0xED, 0x41 | s.r << 3];
      bad(); break;
    }
  }
  bad();
}

module.exports = { assemble, AsmError };

if (require.main === module) {
  const a = process.argv.slice(2), defines = {}; let o = null, l = null, src = null;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '-D') { const [k, v] = a[++i].split('='); defines[k] = v === undefined ? 1 : evaluate(v, { pc: 0, sym: new Map(), final: true }).v; }
    else if (a[i] === '-o') o = a[++i];
    else if (a[i] === '-l') l = a[++i];
    else src = a[i];
  }
  if (!src) { console.error('usage: node tools/zasm.js [-D NAME=value ...] [-o out.bin] [-l out.lst] source.asm'); process.exit(2); }
  try {
    const r = assemble(src, { defines });
    if (o) fs.writeFileSync(o, r.bytes);
    if (l) fs.writeFileSync(l, r.list.map(x => (x.pc === null ? '     =' + x.equ.toString(16).toUpperCase().padStart(4, '0') : x.pc.toString(16).toUpperCase().padStart(4, '0') + '  ') + ' ' + x.bytes.map(b => b.toString(16).toUpperCase().padStart(2, '0')).join('').padEnd(16).slice(0, 16) + ' ' + x.L.text).join('\n') + '\n');
    console.log(path.basename(src) + ': ' + r.bytes.length + ' bytes, ' + r.start.toString(16).toUpperCase().padStart(4, '0') + 'h-' + (r.end - 1).toString(16).toUpperCase().padStart(4, '0') + 'h');
  } catch (e) {
    if (e instanceof AsmError) { console.error(e.message); process.exit(1); }
    throw e;
  }
}
