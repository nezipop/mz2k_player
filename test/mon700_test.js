// mon700_test.js -- the player's own MZ-700 monitor (MZP-700: monitor/src/mon80k.asm with MZ700 = 1 -> web/js/mon700.js)
//   and characters (web/js/font700.js), 2026-12-10.
//   CI (no ROM): web/js/mon700.js and font700.js are what the sources make (and mon80k.js stays what it was); the
//   entry table; the player takes it for an MZ-700 monitor; it starts (name, prompt, interrupts off, IM 1, 1038h, the
//   interrupt mask on, the colours white on blue); PRNT (characters, controls, the other codes as a space, scrolling),
//   GETKY on the 700's matrix, BRKEY, GETL (CR, DEL, INST, SHIFT + BREAK), L (PLAY, the file run with SP = 10F0h and
//   interrupts off), J, M, S, V, B, the clock, the tape written at the 700's pulses and read back, the bell's pitch.
//   With the user's MZ-700 monitor ROM in rom700/ (not distributed): the same probes on it and the answers compared.
//   With MZ700_GAME=file.mzt (a game of the user's; never in the repository): both load it from the tape (about 3 min
//   for 26 KB) and run it; the screens 3 s later must be the same.
//   node test/mon700_test.js
'use strict';
const fs = require('fs'), path = require('path');
const { MZ80K } = require('../web/js/mz80k.js');
const { MZ700 } = require('../web/js/mz700.js');
const build = require('../monitor/tools/build.js');
const mkfont = require('../monitor/tools/mkfont.js');
require('../web/js/mon700.js');
require('../web/js/font80k.js');
require('../web/js/font700.js');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info !== undefined && info !== '' ? '  ' + info : '')); if (!c) bad++; };
const hex = v => v.toString(16).toUpperCase().padStart(2, '0');
const H = MZ700.CPU_HZ;

const OWN = MZMON700.bytes();
ok('web/js/mon700.js is what monitor/src assembles to (MZ700 = 1)', fs.readFileSync(build.OUT700, 'utf8') === build.make('700'), 'run: node monitor/tools/build.js');
ok('web/js/mon80k.js is still what it assembles to (MZ700 = 0)', fs.readFileSync(build.OUT, 'utf8') === build.make('80k'));
ok('4096 bytes, named MZP-700', OWN.length === 4096 && MZMON700.name === 'MZP-700');
{
  const jp = []; for (let a = 0; a <= 0x47; a += 3) jp.push(OWN[a < 0x36 ? a : a + 2] === 0xC3);
  ok('the entries 0000h-0047h are JPs, 0038h is JP 1038h', jp.every(Boolean) && OWN[0x38] === 0xC3 && OWN[0x39] === 0x38 && OWN[0x3A] === 0x10);
  ok('the player takes it for an MZ-700 monitor', MZ80K.monitorKind(OWN) === '700');
}
// ---- the characters ----
{
  ok('web/js/font700.js is what monitor/font makes', fs.readFileSync(mkfont.OUT700, 'utf8') === mkfont.make700(), 'run: node monitor/tools/mkfont.js');
  const f = MZFONT700.bytes(), k = MZFONT80K.bytes(), ch = (fnt, c) => Array.from(fnt.subarray(c * 8, c * 8 + 8)).join();
  const dots = c => f.subarray(c * 8, c * 8 + 8).reduce((n, b) => n + b.toString(2).replace(/0/g, '').length, 0);
  ok('4 KB: two sets of 256', f.length === 4096);
  const set1 = [...Array(256).keys()].filter(c => ch(f, c) !== ch(k, c));
  ok('the first set: the MZ-80K\'s, with an arrow at 40h and at 80h', set1.join() === '64,128' && dots(0x40) > 0 && dots(0x80) > 0, set1.map(hex).join(' '));
  const own2 = new Set(mkfont.OWN2);
  const set2 = [...Array(256).keys()].filter(c => !own2.has(c) && ch(f, 256 + c) !== (c === 0xF0 ? ch(f, 0) : ch(f, c)));
  ok('the second set: the first set\'s character at the same code (F0h blank) but its own ' + own2.size, set2.length === 0 && own2.size === 83, set2.map(hex).join(' '));
  const blank2 = mkfont.OWN2.filter(c => !dots(256 + c)), same2 = mkfont.OWN2.filter(c => ch(f, 256 + c) === ch(f, c));
  ok('the second set\'s own (lowercase, hiragana, ...): all drawn, none the same as the first set\'s', !blank2.length && !same2.length, blank2.concat(same2).map(hex).join(' '));
}

// ---- probes: each runs on a monitor ROM and answers with plain data ----
const { MZKEYS700 } = require('../web/js/keymap.js');
const KM = {}; for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') KM[ch] = MZKEYS700.K['Key' + ch]; for (const d of '0123456789') KM[d] = MZKEYS700.K['Digit' + d];
KM['\r'] = MZKEYS700.K.Enter; KM[' '] = MZKEYS700.K.Space;
const K = n => { const k = MZKEYS700.K[n]; return [k[0], 1 << k[1]]; };
const SHIFT = [8, 1], BREAK = [8, 0x80], LEFT = K('ArrowLeft'), DEL = K('Backspace'), INST = K('Insert'), GRAPH = [0, 0x40];
const boot = rom => { const mz = new MZ700({ monitor: rom, seed: 7 }); mz.autoTape = false; mz.run(H); return mz; };
const call = (mz, addr, regs, maxT) => {
  const c = mz.cpu; [0xCD, addr & 255, addr >> 8, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1300 + i] = b; });
  Object.assign(c, regs || {}); c.pc = 0x1300; c.sp = 0x10F0; c.halted = false;
  const t0 = c.t; while (c.t - t0 < (maxT || H) && c.pc !== 0x1303) mz.run(200);
  return c.pc === 0x1303;
};
const press = (mz, k, shift) => { if (shift) mz.key(8, 1, 1); mz.run(5e4); mz.key(k[0], k[1], 1); mz.run(2e5); mz.key(k[0], k[1], 0); if (shift) mz.key(8, 1, 0); mz.run(2e5); };
const type = (mz, s) => { for (const ch of s) press(mz, [KM[ch][0], 1 << KM[ch][1]]); };
const row = (mz, y) => Array.from(mz.vram.subarray(y * 40, y * 40 + 40));
const xy = mz => [mz.ram[0x1171], mz.ram[0x1172]];
const mkMZT = (name, load, body, exec) => {
  const h = new Uint8Array(128); h[0] = 1; (name + '\r').split('').forEach((c, i) => { h[1 + i] = c.charCodeAt(0); });
  exec = exec === undefined ? load : exec;
  h[0x12] = body.length & 255; h[0x13] = body.length >> 8; h[0x14] = load & 255; h[0x15] = load >> 8; h[0x16] = exec & 255; h[0x17] = exec >> 8;
  const m = new Uint8Array(128 + body.length); m.set(h); m.set(body, 128); return m;
};
const P = {
  prntTable(rom) { const mz = boot(rom), t = []; for (let a = 0x20; a < 0x100; a++) { call(mz, 0x12, { a: 0x15 }); mz.vram[0] = 0xEE; call(mz, 0x12, { a }); t.push(mz.vram[0]); } return t; },
  controls(rom) {
    const out = [];
    for (let code = 0; code < 0x20; code++) {
      const mz = boot(rom); for (const a of [0x16, 0x41, 0x42, 0x0D, 0x43]) call(mz, 0x12, { a });
      call(mz, 0x12, { a: code }); out.push([code, ...xy(mz), mz.vram[0], mz.vram[1], mz.vram[40], mz.vram[41]]);
    }
    return out;
  },
  tabs(rom) { const mz = boot(rom), r = []; for (const x of [0, 1, 9, 10, 11, 19, 25, 29, 30, 35, 39]) { mz.ram[0x1171] = x; mz.ram[0x1194] = x; mz.ram[0x1172] = 2; call(mz, 0x0F); r.push(xy(mz).join('/')); } return r; },
  scroll(rom) { const mz = boot(rom); call(mz, 0x12, { a: 0x16 }); call(mz, 0x12, { a: 0x41 }); mz.ram[0x1171] = 0; mz.ram[0x1172] = 24; call(mz, 0x12, { a: 0x42 }); call(mz, 0x12, { a: 0x0D }); return [row(mz, 23)[0], row(mz, 24)[0], ...xy(mz), mz.vram[0]]; },
  msg(rom) {
    const r = [];
    for (const e of [0x15, 0x18]) {
      const mz = boot(rom); call(mz, 0x12, { a: 0x16 }); [0x41, 0x11, 0x42, 0x16, 0x43, 0x0D, 0x44, 0x0D].forEach((b, i) => { mz.ram[0x1400 + i] = b; });
      call(mz, e, { d: 0x14, e: 0 }); r.push([...xy(mz), ...row(mz, 0).slice(0, 6), mz.cpu.d, mz.cpu.e]);
    }
    return r;
  },
  // every key (and with SHIFT) through GETKY; none -> 0; then some keys together
  getky(rom) {
    const mz = boot(rom), r = [];
    for (const sh of [0, 1]) for (let rw = 0; rw < 10; rw++) for (let b = 0; b < 8; b++) {
      if (rw === 8 && b === 0) continue;
      mz.keys.fill(0); if (sh) mz.key(8, 1, 1); mz.key(rw, 1 << b, 1); mz.run(4e4); call(mz, 0x1B, { a: 0x55 }); r.push(mz.cpu.a);
    }
    for (const ks of [[], [K('KeyA'), K('KeyB')], [K('KeyZ'), K('KeyX')], [GRAPH, K('KeyA')], [DEL, INST], [[8, 0x40], K('KeyA')]]) {
      mz.keys.fill(0); ks.forEach(k => mz.key(k[0], k[1], 1)); call(mz, 0x1B, { a: 0x55 }); r.push(mz.cpu.a);
    }
    mz.keys.fill(0);
    return r;
  },
  brkey(rom) {
    const mz = boot(rom), r = [];
    for (const ks of [[], [BREAK], [SHIFT], [SHIFT, BREAK], [SHIFT, [9, 8]]]) { mz.keys.fill(0); ks.forEach(k => mz.key(k[0], k[1], 1)); call(mz, 0x1E, { a: 0x55 }); r.push((mz.cpu.f & 0x40) ? 'Z' : 'NZ'); }
    return r;
  },
  getl(rom, keys) {
    const mz = boot(rom), c = mz.cpu; [0xCD, 3, 0, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1300 + i] = b; });
    c.d = 0x14; c.e = 0; c.pc = 0x1300; c.sp = 0x10F0; mz.ram.fill(0xEE, 0x1400, 0x1460); mz.run(7e5);
    keys(mz); mz.run(7e5);
    return [c.pc === 0x1303, ...xy(mz), ...Array.from(mz.ram.subarray(0x1400, 0x1430))];
  },
  // GETL with each display code on the row (column 1): the character code it gives
  getlTable(rom) {
    const mz = boot(rom), c = mz.cpu, t = [];
    for (let d = 0; d < 256; d++) {
      mz.ram[0x1171] = 0; mz.ram[0x1172] = 5; mz.vram.fill(0, 200, 240); mz.vram[201] = d; mz.vram[202] = 1;
      [0xCD, 3, 0, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1300 + i] = b; }); c.d = 0x14; c.e = 0; c.pc = 0x1300; c.sp = 0x10F0; c.halted = false; mz.run(1e5);
      mz.key(0, 1, 1); for (let i = 0; i < 100 && c.pc !== 0x1303; i++) mz.run(2e4); mz.key(0, 1, 0); for (let i = 0; i < 100 && c.pc !== 0x1303; i++) mz.run(2e4);
      t.push(c.pc === 0x1303 ? mz.ram[0x1401] : -1);
    }
    return t;
  },
  // TIMST 43000 s AM, then TIMRD at 0.5, 1.5, 2.5 s
  clock(rom) {
    const mz = boot(rom), r = []; [0x3E, 0, 0x11, 0xF8, 0xA7, 0xCD, 0x33, 0, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1200 + i] = b; });
    mz.cpu.pc = 0x1200; mz.cpu.sp = 0x10F0; mz.run(H / 2);
    for (let k = 0; k < 3; k++) { call(mz, 0x3B); r.push(mz.cpu.a + '/' + (mz.cpu.e + 256 * mz.cpu.d)); mz.run(H - 2e5); }
    return r;
  },
  // L: the state the file is started in
  load(rom, file, until, maxSec) {
    const mz = boot(rom), c = mz.cpu; type(mz, 'L\r'); mz.run(H / 2);
    const play = /PLAY/.test(mz.screenText());
    mz.tape.load(file);
    let hit = null; const os = c.step.bind(c);
    c.step = function () { os(); if (!hit && c.pc === until) hit = { sp: c.sp, iff: c.iff1, t: c.t }; };
    const t0 = c.t; while (!hit && c.t - t0 < H * (maxSec || 60)) mz.run(4e4);
    return { play, hit: !!hit, sp: hit && hit.sp, iff: hit && hit.iff, sec: hit ? Math.round((hit.t - t0) / H) : null, screen: mz.screenText(), mz, j1038: mz.ram[0x1038] };
  },
  // WRINF + WRDAT of a 4-byte file: the file the deck gets, the pulses (kind and length runs), the highs' lengths, A / F
  write(rom) {
    const mz = boot(rom), c = mz.cpu;
    const h = new Uint8Array(128); h[0] = 1; 'SAVED\r'.split('').forEach((ch, i) => { h[1 + i] = ch.charCodeAt(0); }); h[0x12] = 4; h[0x15] = 0x20; h[0x17] = 0x20;
    mz.ram.set(h, 0x10F0); mz.ram.set([0xFF, 0x00, 0x81, 0x55], 0x2000);
    [0xCD, 0x21, 0, 0xF5, 0xCD, 0x24, 0, 0xF5, 0x18, 0xFE].forEach((v, i) => { mz.ram[0x1300 + i] = v; });
    mz.tape.blank(); c.pc = 0x1300; c.sp = 0x10F0;
    const ev = [], ow = mz.writeData.bind(mz); mz.writeData = l => { ev.push([c.t, l]); ow(l); };
    let saved = null; mz.tape.onsave = m => { saved = m; };
    const t0 = c.t; while (c.pc !== 0x1308 && c.t - t0 < H * 90) mz.run(2e4);
    const runs = [], highs = { S: [], L: [] };
    for (let i = 0; i + 1 < ev.length; i++) if (ev[i][1] && !ev[i + 1][1]) {
      const hi = ev[i + 1][0] - ev[i][0], k = hi > 1200 ? 'L' : 'S'; highs[k].push(hi);
      const last = runs[runs.length - 1]; if (last && last[0] === k) last[1]++; else runs.push([k, 1]);
    }
    return { done: c.pc === 0x1308, saved: saved && Array.from(saved), runs: runs.map(r => r.join('')).join(' '), highs, af: [mz.ram[0x10EF], mz.ram[0x10EE] & 0x41, mz.ram[0x10ED], mz.ram[0x10EC] & 0x41] };
  },
  tapeCalls(rom, entries, opt) {
    opt = opt || {};
    const mz = boot(rom), c = mz.cpu, code = [];
    for (const e of entries) code.push(0xCD, e, 0, 0xF5);
    code.push(0x18, 0xFE); code.forEach((v, i) => { mz.ram[0x1300 + i] = v; });
    const f = mkMZT('E', 0x2000, [1, 2, 3, 4]);
    if (opt.blank) mz.tape.blank(); else mz.tape.load(f);
    mz.ram.set(f.subarray(0, 128), 0x10F0); mz.ram.set(opt.clear ? [0, 0, 0, 0] : [1, 2, 3, opt.diff ? 9 : 4], 0x2000);
    if (opt.spoil) { const o = mz.rdata.bind(mz); mz.rdata = t => opt.spoil(t / H) ? 0 : o(t); }
    if (opt.brk) { mz.key(8, 0x80, 1); mz.key(8, 1, 1); }
    c.pc = 0x1300; c.sp = 0x10F0; const end = 0x1300 + code.length - 2;
    while (c.pc !== end && c.t < H * 90) mz.run(2e4);
    const r = []; for (let i = 0; i < entries.length; i++) { const sp = 0x10F0 - 2 * (i + 1); r.push(hex(mz.ram[sp + 1]) + ((mz.ram[sp] & 0x40) ? ' Z' : ' NZ') + ((mz.ram[sp] & 1) ? ' C' : ' NC')); }
    return { done: c.pc === end, r, motor: mz.motor, mem: Array.from(mz.ram.subarray(0x2000, 0x2004)).join() };
  },
};
// a sound entry (with DE -> the notes at 1400h, or registers): the writes to E004h-E008h, as [ms from the call, port, value]
const sound = (rom, entry, regs, notes, pre) => {
  const mz = boot(rom), c = mz.cpu;
  if (pre) pre(mz);
  if (notes) { notes.split('').forEach((ch, i) => { mz.ram[0x1400 + i] = ch.charCodeAt(0); }); mz.ram[0x1400 + notes.length] = 0x0D; }
  [0xCD, entry, 0, 0xF5, 0x18, 0xFE].forEach((v, i) => { mz.ram[0x1300 + i] = v; }); Object.assign(c, regs || {}); c.pc = 0x1300; c.sp = 0x10F0;
  const log = [], ow = mz.ioWrite.bind(mz), t0 = c.t;
  mz.ioWrite = (r, v) => { if (r >= 4 && r <= 8) log.push([(c.t - t0) / H * 1000, r, v]); ow(r, v); };
  while (c.pc !== 0x1304 && c.t - t0 < H * 10) mz.run(1e3);
  return { done: c.pc === 0x1304, log, ms: (c.t - t0) / H * 1000, a: mz.ram[0x10EF], f: mz.ram[0x10EE] };
};
const xtemp = n => mz => { [0x3E, n, 0xCD, 0x41, 0, 0x18, 0xFE].forEach((v, i) => { mz.ram[0x1500 + i] = v; }); mz.cpu.pc = 0x1500; mz.cpu.sp = 0x10F0; mz.run(4e5); };
const SOUNDS = {
  'BELL': [0x3E],
  'MELDY C3 R3 D': [0x30, { d: 0x14, e: 0 }, 'C3R3D'],
  'MELDY lower C, higher A, B (length 0)': [0x30, { d: 0x14, e: 0 }, '\xCFC0\xD7A0B0'],
  'MELDY the notes (no #C: the ROM plays C there)': [0x30, { d: 0x14, e: 0 }, 'C0D#DEF#FG#GA#AB#B#E'],
  'MELDY the lengths 0-9': [0x30, { d: 0x14, e: 0 }, 'C0C1C2C3C4C5C6C7C8C9'],
  'XTEMP 7, MELDY C0': [0x30, { d: 0x14, e: 0 }, 'C0', xtemp(7)],
  'XTEMP 1, MELDY C0': [0x30, { d: 0x14, e: 0 }, 'C0', xtemp(1)],
  'MELDY, SHIFT + BREAK': [0x30, { d: 0x14, e: 0 }, 'C9', mz => { mz.key(8, 0x80, 1); mz.key(8, 1, 1); }],
  'MSTA (1234h at 11A1h)': [0x44, {}, null, mz => { mz.ram[0x11A1] = 0x34; mz.ram[0x11A2] = 0x12; }],
  'MSTP': [0x47],
};
const soundShape = r => { const g = []; for (const [t, p, v] of r.log) { const last = g[g.length - 1]; if (last && Math.abs(last.t - t) < 1) last.w.push(p + '=' + hex(v)); else g.push({ t, w: [p + '=' + hex(v)] }); } return g; };
const GETLS = {
  'AB CR': mz => type(mz, 'AB\r'),
  'ABC left left DEL CR': mz => { type(mz, 'ABC'); press(mz, LEFT); press(mz, LEFT); press(mz, DEL); type(mz, '\r'); },
  'ABC left left INST CR': mz => { type(mz, 'ABC'); press(mz, LEFT); press(mz, LEFT); press(mz, INST); type(mz, '\r'); },
  'AB SHIFT+BREAK': mz => { type(mz, 'AB'); press(mz, BREAK, 1); },
};
const TAPECASES = {
  'RDINF RDDAT': [[0x27, 0x2A]],
  'RDDAT alone (the header\'s mark passed over, the body read)': [[0x2A], { clear: true }],
  'RDINF VERFY (same)': [[0x27, 0x2D]],
  'RDINF VERFY (different)': [[0x27, 0x2D], { diff: true }],
  'RDINF, SHIFT + BREAK': [[0x27], { brk: true }],
  'RDINF, the header\'s first copy spoilt': [[0x27], { spoil: s => s > 11.8 && s < 11.85 }],
  'RDINF, both copies spoilt': [[0x27], { spoil: s => (s > 11.8 && s < 11.85) || (s > 12.5 && s < 12.55) }],
  'WRINF, SHIFT + BREAK at RECORD.PLAY': [[0x21], { brk: true, blank: true }],
};

// ---- the player's monitor on its own (CI) ----
{
  const mz = boot(OWN), s = mz.screenText().split('\n');
  ok('starts: its name on the first row, the prompt * on the second', /MONITOR MZP-700/.test(s[0]) && mz.vram[40] === 0x6B && mz.cpu.pc < 0x1000, JSON.stringify(s[0]));
  ok('interrupts off at the prompt, IM 1, 1038h = JP, the interrupt mask on (8255 C bit 2)', !mz.cpu.iff1 && mz.cpu.im === 1 && mz.ram[0x1038] === 0xC3 && (mz.pc & 4) === 4);
  ok('the screen cleared white on blue (71h)', mz.vram.subarray(0x800, 0x800 + 1000).every(v => v === 0x71));
  mz.vram.fill(0x07, 0x800); call(mz, 0x12, { a: 0x16 });
  ok('PRNT 16h (clear) puts the colours back to 71h', mz.vram.subarray(0x800, 0x800 + 1000).every(v => v === 0x71));
}
{
  const t = P.prntTable(OWN);
  ok('PRNT: A-Z, 0-9 as the display codes 01h-1Ah, 20h-29h; 6Ah-6Fh a space', t[0x41 - 0x20] === 0x01 && t[0x5A - 0x20] === 0x1A && t[0x30 - 0x20] === 0x20 && t[0x39 - 0x20] === 0x29 && t[0] === 0 && [0x6A, 0x6F].every(a => t[a - 0x20] === 0));
  const c = P.controls(OWN);
  const at = code => c[code].slice(1, 3).join(',');
  ok('PRNT controls: CR, down, up, right, left, home, clear', at(0x0D) === '0,2' && at(0x11) === '1,2' && at(0x12) === '1,0' && at(0x13) === '2,1' && at(0x14) === '0,1' && at(0x15) === '0,0' && at(0x16) === '0,0' && c[0x16][3] === 0 && c[0x15][3] === 1,
    [0x0D, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16].map(at).join(' '));
  ok('PRNT shows the other codes below 20h as a space', c.filter(x => ![0x0D, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16].includes(x[0])).every(x => x[1] === 2 && x[2] === 1 && x[6] === 0));
  ok('PRNTT: tabs at 10, 20, 30, a new line from 30', P.tabs(OWN).join(' ') === '10/2 10/2 10/2 20/2 20/2 20/2 30/2 30/2 0/3 0/3 0/3', P.tabs(OWN).join(' '));
  const sc = P.scroll(OWN);
  ok('a new line on the bottom row scrolls', sc[0] === 0x02 && sc[1] === 0 && sc[2] === 0 && sc[3] === 24, sc.map(hex).join(' '));
  const m = P.msg(OWN);
  ok('MSG obeys controls, MSGX shows them (11h -> C1h), DE kept', m[0][2] === 0x03 && m[1].slice(2, 7).join() === [0x01, 0xC1, 0x02, 0xC6, 0x03].join() && m[0][8] === 0x14 && m[1][9] === 0, m.map(x => x.map(hex).join(' ')).join(' | '));
  const k = P.getky(OWN), at8 = (r, b, sh) => k[sh * 79 + r * 8 + b - (r > 8 || (r === 8 && b > 0) ? 1 : 0)];
  ok('GETKY on the 700\'s keys: A 41h, SHIFT+1 21h, CR 66h, ↑ 12h, DEL 60h, SHIFT+BREAK 64h', at8(4, 7, 0) === 0x41 && at8(5, 7, 1) === 0x21 && at8(0, 0, 0) === 0x66 && at8(7, 5, 0) === 0x12 && at8(7, 6, 0) === 0x60 && at8(8, 7, 1) === 0x64,
    [at8(4, 7, 0), at8(5, 7, 1), at8(0, 0, 0), at8(7, 5, 0), at8(7, 6, 0), at8(8, 7, 1)].map(hex).join(' '));
  const multi = k.slice(158);
  ok('GETKY: none 0; two keys: the lower row, in a row the higher bit; GRAPH first gives 0', multi.map(hex).join(' ') === '00 41 5A 00 61 41', multi.map(hex).join(' '));
  ok('BRKEY: Z only with SHIFT and BREAK', P.brkey(OWN).join(' ') === 'NZ NZ NZ Z NZ', P.brkey(OWN).join(' '));
  const g = P.getl(OWN, GETLS['AB CR']);
  ok('GETL: the row as characters, the blanks at its end and a 41st byte 0Dh', g[0] && g.slice(3, 7).join() === [0x2A, 0x41, 0x42, 0x0D].join() && g[3 + 40] === 0x0D && g[3 + 41] === 0xEE, g.slice(3, 8).map(hex).join(' '));
  const gd = P.getl(OWN, GETLS['ABC left left DEL CR']), gi = P.getl(OWN, GETLS['ABC left left INST CR']), gb = P.getl(OWN, GETLS['AB SHIFT+BREAK']);
  ok('GETL: DEL, INST, SHIFT + BREAK', gd.slice(3, 7).map(hex).join(' ') === '2A 42 43 0D' && gi.slice(3, 8).map(hex).join(' ') === '2A 41 20 42 43' && gb.slice(3, 5).map(hex).join(' ') === '1B 0D',
    [gd, gi, gb].map(x => x.slice(3, 8).map(hex).join(' ')).join(' | '));
  const L = P.load(OWN, mkMZT('TESTPROG', 0x1200, [0x21, 0x90, 0xD1, 0x36, 0x0F, 0x18, 0xFE]), 0x1205);
  ok('L: PLAY, then the file runs with SP = 10F0h, interrupts off', L.play && L.hit && L.sp === 0x10F0 && !L.iff && L.mz.vram[400] === 0x0F && /LOADING TESTPROG/.test(L.screen),
    L.hit ? 'SP ' + L.sp.toString(16) + ', ' + L.sec + ' s' : JSON.stringify(L.screen.split('\n').filter(x => x.trim())));
  {
    const mz = boot(OWN); type(mz, 'L\r'); mz.run(H / 2); press(mz, BREAK, 1); mz.run(H / 2);
    ok('L: SHIFT + BREAK at PLAY goes back to the prompt', mz.cpu.pc < 0x1000 && mz.vram[mz.ram[0x1172] * 40] === 0x6B, JSON.stringify(mz.screenText().split('\n').filter(x => x.trim())));
  }
  for (const line of ['J1300\r', 'J 1300\r']) {
    const mz = boot(OWN); [0x21, 0x91, 0xD1, 0x36, 0x05, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1300 + i] = b; });
    type(mz, line); mz.run(H / 2);
    ok(line.trim() + ' runs from 1300h', mz.cpu.pc === 0x1305 && mz.vram[401] === 0x05, mz.cpu.pc.toString(16));
  }
  {
    const mz = boot(OWN); mz.ram.set([0x11, 0x22, 0x33], 0x1300);
    type(mz, 'M1300\r'); type(mz, 'AB\r'); type(mz, '\r'); type(mz, 'CD\r'); press(mz, BREAK, 1); mz.run(H / 4);
    const lines = mz.screenText().split('\n').slice(2, 5).join('|');
    ok('M1300: "1300 11", typed over: AB, (kept), CD; SHIFT + BREAK back to the prompt', lines === '1300 AB|1301 22|1302 CD' && [...mz.ram.subarray(0x1300, 0x1303)].map(hex).join(' ') === 'AB 22 CD' && mz.cpu.pc < 0x1000 && mz.vram[mz.ram[0x1172] * 40] === 0x6B,
      JSON.stringify(lines) + ' ' + [...mz.ram.subarray(0x1300, 0x1303)].map(hex).join(' '));
  }
  {
    const mz = boot(OWN); mz.ram.set([0xC3, 0x00, 0x20, 0x55], 0x2000); mz.tape.blank();
    let saved = null; mz.tape.onsave = m => { saved = m; };
    type(mz, 'S2000 2003 2000\r'); const q = /^FILENAME\./m.test(mz.screenText()) && mz.vram.includes(0x49);   // ('?' is 49h, not in screenText)
    type(mz, 'TEST\r'); for (let i = 0; i < 40 && !saved; i++) mz.run(H); mz.run(H / 2);
    const want = mkMZT('TEST', 0x2000, [0xC3, 0x00, 0x20, 0x55]); want.fill(0x0D, 6, 0x12);   // (the name padded with 0Dh)
    ok('S2000 2003 2000: FILENAME?, then the file on the tape, WRITING TEST, OK', q && !!saved && saved.length === want.length && saved.every((v, i) => (i >= 0x18 && i < 128) || v === want[i]) && /WRITING TEST/.test(mz.screenText()) && /^OK$/m.test(mz.screenText()),
      JSON.stringify(mz.screenText().split('\n').filter(x => x.trim())));
    for (const diff of [false, true]) {
      const v = boot(OWN); v.ram.set([0xC3, 0x00, 0x20, diff ? 0x56 : 0x55], 0x2000); type(v, 'V\r'); v.tape.load(saved);
      for (let i = 0; i < 40 && v.cpu.pc < 0x1000 && !/OK$|ER\.$/m.test(v.screenText()); i++) v.run(H);
      ok('V after S: ' + (diff ? 'a byte changed -> CHECK SUM ER.' : 'OK'), diff ? /CHECK SUM ER\./.test(v.screenText()) : /^OK$/m.test(v.screenText()), JSON.stringify(v.screenText().split('\n').filter(x => x.trim())));
    }
  }
  {
    const mz = boot(OWN), ev = []; mz.onspeaker = (t, v) => ev.push(v);
    type(mz, 'A'); const quiet = ev.length; press(mz, DEL);
    type(mz, 'B\r'); ev.length = 0; type(mz, 'A'); const loud = ev.length; press(mz, DEL);
    type(mz, 'B\r'); ev.length = 0; type(mz, 'A');
    ok('B: the bell on each key, B again: off', quiet === 0 && loud > 50 && ev.length === 0, quiet + ' / ' + loud + ' / ' + ev.length);
  }
  {
    const mz = boot(OWN); [0x3E, 0, 0x11, 0xBE, 0xA8, 0xCD, 0x33, 0, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1200 + i] = b; });
    mz.cpu.pc = 0x1200; mz.cpu.sp = 0x10F0; mz.run(H * 5.5);
    [0xCD, 0x3B, 0, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1210 + i] = b; }); mz.cpu.pc = 0x1210; mz.run(2e5);
    const s = mz.cpu.e + 256 * mz.cpu.d;
    ok('the clock (the line counter): TIMST 43198 s AM, 5.5 s later TIMRD says PM, 3 s', mz.cpu.a === 1 && s === 3, 'A ' + mz.cpu.a + ', ' + s + ' s');
  }
  {
    const w = P.write(OWN);
    const want = Array.from(mkMZT('SAVED', 0x2000, [0xFF, 0x00, 0x81, 0x55]));
    ok('WRINF + WRDAT: the deck gets the same file', w.done && !!w.saved && w.saved.length === want.length && w.saved.every((v, i) => (i >= 0x18 && i < 128) || v === want[i]));
    ok('WRINF + WRDAT: leader 22000 short, mark 40 long 40 short; body 11000, 20 / 20; each block twice', /^S22000 L40 S40 L2 /.test(w.runs) && /S11000 L20 S20 L/.test(w.runs) && (w.runs.match(/S256/g) || []).length === 2, w.runs.slice(0, 40));
    const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
    ok('the pulses: short high about 816 T, long about 1612 T (the 700\'s)', Math.abs(avg(w.highs.S) - 816) < 20 && Math.abs(avg(w.highs.L) - 1612) < 20, avg(w.highs.S).toFixed(0) + ' / ' + avg(w.highs.L).toFixed(0));
    ok('WRINF / WRDAT: NZ, NC', w.af[1] === 0 && w.af[3] === 0, w.af.map(hex).join(' '));
    const want2 = { 'RDINF RDDAT': '00 Z NC|00 Z NC', 'RDDAT alone (the header\'s mark passed over, the body read)': '00 Z NC', 'RDINF VERFY (same)': '00 Z NC|00 Z NC', 'RDINF VERFY (different)': '00 Z NC|01 NZ C', 'RDINF, SHIFT + BREAK': '02 Z C',
      'RDINF, the header\'s first copy spoilt': '00 Z NC', 'RDINF, both copies spoilt': '01 Z C', 'WRINF, SHIFT + BREAK at RECORD.PLAY': '00 Z C' };
    for (const [n, [e, o]] of Object.entries(TAPECASES)) {
      const r = P.tapeCalls(OWN, e, o);
      ok('tape: ' + n + ' -> A / flags ' + want2[n], r.done && r.r.join('|') === want2[n] && !r.motor && (!e.includes(0x2A) || r.mem === '1,2,3,4'), r.r.join('|') + (r.motor ? ' (motor left on)' : '') + ' ' + r.mem);
    }
  }
  {
    const mz = boot(OWN), ev = []; mz.onspeaker = (t, v) => { if (v === 5) ev.push(t); };
    call(mz, 0x3E);
    const hz = ev.length > 2 ? (ev.length - 1) / ((ev[ev.length - 1] - ev[0]) / H) : 0, ms = ev.length ? (ev[ev.length - 1] - ev[0]) / H * 1000 : 0;
    ok('BELL: about 880 Hz for about 58 ms', Math.abs(hz - 880) < 5 && Math.abs(ms - 57) < 3, hz.toFixed(0) + ' Hz, ' + ms.toFixed(0) + ' ms');
  }
  {
    const shape = n => { const [e, r, notes, pre] = SOUNDS[n]; return soundShape(sound(OWN, e, r, notes, pre)); };
    const fmt = g => g.map(x => x.t.toFixed(0) + ':' + x.w.join(',')).join(' ');
    let g = shape('BELL');
    ok('BELL: 1016 (881 Hz at CPU / 4) for 58 ms, then counter 0 stopped (square wave mode)', g.length === 2 && g[0].w.join() === '4=F8,4=03,8=01' && Math.abs(g[1].t - 57.8) < 1 && g[1].w.join() === '7=36,8=00', fmt(g));
    g = shape('MELDY C3 R3 D');
    ok('MELDY: on TEMPO\'s rise; C (3420) length 3 = 941 ms at tempo 4, a rest, D (3048)', g.length === 4 && g[0].w.join() === '4=5C,4=0D,8=01' && g[1].w.join() === '7=36,8=00' && g[2].w.join() === '4=E8,4=0B,8=01' && Math.abs(g[1].t - g[0].t - 941) < 2 && Math.abs(g[3].t - g[2].t - 941) < 2, fmt(g));
    g = shape('MELDY the notes (no #C: the ROM plays C there)');
    ok('MELDY: the scale C ... #B (A = 2032: 440 Hz)', g.slice(0, 13).map(x => x.w.slice(0, 2).join()).join(' ') === '4=5C,4=0D 4=E8,4=0B 4=3C,4=0B 4=9C,4=0A 4=04,4=0A 4=74,4=09 4=EC,4=08 4=6C,4=08 4=F0,4=07 4=80,4=07 4=14,4=07 4=B0,4=06 4=04,4=0A', fmt(g).slice(0, 120));
    g = shape('XTEMP 7, MELDY C0');
    ok('XTEMP 7: length 0 = 59 ms', g.length === 2 && Math.abs(g[1].t - g[0].t - 59) < 2, fmt(g));
    const b = sound(OWN, ...SOUNDS['MELDY, SHIFT + BREAK']);
    ok('MELDY: SHIFT + BREAK stops it at once, C', b.done && b.ms < 2 && (b.f & 1), b.ms.toFixed(1) + ' ms, F ' + hex(b.f));
    ok('MSTA sounds the count at 11A1h, MSTP stops (A = 0, Z)', shape('MSTA (1234h at 11A1h)').map(x => x.w.join()).join() === '4=34,4=12,8=01' && shape('MSTP').map(x => x.w.join()).join() === '7=36,8=00' && sound(OWN, 0x47).a === 0);
  }
}
{ // the start screen drawn with the own characters
  const mz = new MZ700({ monitor: OWN, cg: MZFONT700.bytes(), seed: 7 }); mz.run(H);
  const px = new Uint32Array(640 * 400); mz.render400(px, null, 'color');
  let on = 0; for (let i = 0; i < 640 * 16; i++) if (px[i] === MZ700.COLOR[7]) on++;
  ok('the start screen drawn with the own characters: white dots on the first row', on > 500, on + ' dots');
}

// ---- against the user's MZ-700 monitor ROM (rom700/) ----
const dir = path.join(__dirname, '..', 'rom700');
const roms = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).map(f => path.join(dir, f)).filter(f => fs.statSync(f).size === 4096)
  .map(f => fs.readFileSync(f)).filter(b => MZ80K.monitorKind(b) === '700');
if (!roms.length) console.log('skip: no MZ-700 monitor ROM in rom700/ (the comparison with it)');
for (const rom of roms) {
  const same = (name, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); let info = ''; if (x !== y) { const i = [...x].findIndex((ch, k) => ch !== y[k]); info = 'own ' + x.slice(Math.max(0, i - 30), i + 30) + ' / ROM ' + y.slice(Math.max(0, i - 30), i + 30); } ok('as the ROM: ' + name, x === y, info); };
  same('PRNT, every code 20h-FFh', P.prntTable(OWN), P.prntTable(rom));
  same('PRNT controls (cursor, clearing, the other codes)', P.controls(OWN).map(x => x.slice(0, 3).concat(x[6])), P.controls(rom).map(x => x.slice(0, 3).concat(x[6])));
  same('PRNTT', P.tabs(OWN), P.tabs(rom));
  same('scrolling', P.scroll(OWN), P.scroll(rom));
  same('MSG / MSGX', P.msg(OWN).map(x => x.slice(0, 8)), P.msg(rom).map(x => x.slice(0, 8)));
  same('GETKY, every key and some together', P.getky(OWN), P.getky(rom));
  same('BRKEY', P.brkey(OWN), P.brkey(rom));
  for (const [n, k] of Object.entries(GETLS)) if (n !== 'AB SHIFT+BREAK') same('GETL ' + n, P.getl(OWN, k), P.getl(rom, k));
  same('GETL AB SHIFT+BREAK', P.getl(OWN, GETLS['AB SHIFT+BREAK']).slice(0, 5), P.getl(rom, GETLS['AB SHIFT+BREAK']).slice(0, 5));
  const gt = P.getlTable(rom), go = P.getlTable(OWN);
  same('GETL, every display code but E0h-FFh (the ROM gives what lies past its table there)', go.slice(0, 0xE0), gt.slice(0, 0xE0));
  same('TIMST / TIMRD (before the half day turns)', P.clock(OWN), P.clock(rom));
  const f = mkMZT('TESTPROG', 0x1200, [0x21, 0x90, 0xD1, 0x36, 0x0F, 0x18, 0xFE]);
  const a = P.load(OWN, f, 0x1205), b = P.load(rom, f, 0x1205);
  same('L: PLAY, interrupts, 1038h = JP', [a.play, a.hit, a.iff, a.j1038], [b.play, b.hit, b.iff, b.j1038]);
  ok('as the ROM: L takes as long (within 1 s)', a.sec !== null && b.sec !== null && Math.abs(a.sec - b.sec) <= 1, a.sec + ' / ' + b.sec + ' s');
  console.log('note: the file is started with SP = ' + hex(a.sp >> 8) + hex(a.sp & 255) + 'h here, ' + (b.sp === null ? '?' : hex(b.sp >> 8) + hex(b.sp & 255)) + 'h by the ROM');
  const wo = P.write(OWN), ws = P.write(rom);
  same('WRINF + WRDAT: the file the deck gets, the flags', [wo.saved, wo.af[1], wo.af[3]], [ws.saved, ws.af[1], ws.af[3]]);
  for (const [n, [e, o]] of Object.entries(TAPECASES)) {
    const x = P.tapeCalls(OWN, e, o), y = P.tapeCalls(rom, e, o);
    const r = z => /^WR/.test(n) ? z.r.map(v => v.slice(3)) : z.r;   // (WRINF stopped by BREAK: the ROM's A is not 0; the flags)
    same('tape: ' + n, [x.done, r(x), x.motor, x.mem], [y.done, r(y), y.motor, y.mem]);
  }
  for (const [n, [e, r, notes, pre]] of Object.entries(SOUNDS)) {
    const x = sound(OWN, e, r, notes, pre), y = sound(rom, e, r, notes, pre), a = soundShape(x), b = soundShape(y);
    // the same writes, the times within 1 ms; A and the flags after (MSTA: A only)
    const w = z => z.map(v => v.w.join()).join(' '), d = z => z.map(v => v.t);
    const fl = z => n.startsWith('MSTA') ? hex(z.a) : hex(z.a) + ' ' + hex(z.f & 0xD7);
    ok('as the ROM: sound ' + n, w(a) === w(b) && d(a).every((v, i) => Math.abs(v - d(b)[i]) < 1) && fl(x) === fl(y),
      w(a) === w(b) ? d(a).map(v => v.toFixed(1)).join(' ') + ' / ' + d(b).map(v => v.toFixed(1)).join(' ') + ' | ' + fl(x) + ' / ' + fl(y) : w(a) + ' / ' + w(b));
  }
  const game = process.env.MZ700_GAME;
  if (!game) console.log('skip: MZ700_GAME not set (a game to load and compare)');
  else {
    const gm = fs.readFileSync(game), exec = gm[0x16] | gm[0x17] << 8;
    const shot = r => { const x = P.load(r, gm, exec, 400); if (x.hit) x.mz.run(H * 3); return [x.hit, x.iff, Array.from(x.mz.vram)]; };
    same('the game ' + path.basename(game) + ': loaded, started, the screen 3 s later', shot(OWN), shot(rom));
  }
}
console.log(bad ? 'FAILED: ' + bad : 'mon700: all OK');
process.exit(bad ? 1 : 0);
