// mon80k_test.js -- the player's own MZ-80K monitor (monitor/src/mon80k.asm -> web/js/mon80k.js, 2026-12-10).
//   CI (no ROM): web/js/mon80k.js is what the source assembles to (tools/zasm.js); the entry table; it starts and shows
//   its prompt; PRNT (characters, controls, scrolling), PRNTT, MSG / MSGX, GETKY, BRKEY, GETL (CR, DEL, INST, SHIFT +
//   BREAK), LOAD (PLAY, the file run as SP-1002 runs it: SP = 10F0h, interrupts off), GOTO$, and the clock.
//   With SP-1002 in rom80k/ (the user's; not distributed): the same probes on SP-1002, and the answers compared: every
//   character code through PRNT, every key through GETKY, the controls, the tabs, GETL's buffer, how LOAD starts a
//   file.  With MZ80K_GAME=file.mzt (a game of the user's; never in the repository): both load it from the tape and run
//   it; the screens after a few seconds must be the same.
//   node test/mon80k_test.js
'use strict';
const fs = require('fs'), path = require('path');
const { MZ80K } = require('../web/js/mz80k.js');
const build = require('../monitor/tools/build.js');
const mkfont = require('../monitor/tools/mkfont.js');
require('../web/js/mon80k.js');
require('../web/js/font80k.js');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info !== undefined && info !== '' ? '  ' + info : '')); if (!c) bad++; };
const hex = v => v.toString(16).toUpperCase().padStart(2, '0');

const OWN = MZMON80K.bytes();
ok('web/js/mon80k.js is what monitor/src assembles to', fs.readFileSync(build.OUT, 'utf8') === build.make(), 'run: node monitor/tools/build.js');
ok('4096 bytes', OWN.length === 4096);
{
  ok('web/js/font80k.js is what monitor/font makes', fs.readFileSync(mkfont.OUT, 'utf8') === mkfont.make(), 'run: node monitor/tools/mkfont.js');
  const f = MZFONT80K.bytes(), dots = c => f.subarray(c * 8, c * 8 + 8).reduce((n, b) => n + b.toString(2).replace(/0/g, '').length, 0);
  const blank = [0x00, 0x40, 0x80, 0xF0];
  ok('the own characters: 2 KB, every display code drawn but the blanks (00h 40h 80h F0h)', f.length === 2048 && [...Array(256).keys()].every(c => blank.includes(c) ? dots(c) === 0 : dots(c) > 0),
    [...Array(256).keys()].filter(c => !blank.includes(c) && !dots(c)).map(hex).join(' '));
  const mz = new MZ80K({ monitor: OWN, cg: f, seed: 7 }); mz.run(2e6);
  const px = new Uint32Array(640 * 400); mz.render400(px, null, 'white');
  let on = 0; for (let i = 0; i < 640 * 16; i++) if (px[i] === 0xffffffff) on++;
  ok('the start screen drawn with them: the first row has dots', on > 500, on + ' dots');
}
{
  const jp = []; for (let a = 0; a <= 0x47; a += 3) jp.push(OWN[a < 0x36 ? a : a + 2] === 0xC3);
  ok('the entries 0000h-0047h are JPs, 0038h is JP 1038h', jp.every(Boolean) && OWN[0x38] === 0xC3 && OWN[0x39] === 0x38 && OWN[0x3A] === 0x10);
  ok('the player takes it for an MZ-80K monitor', MZ80K.monitorKind(OWN) === '80k');
}

// ---- probes: each runs on a monitor ROM and answers with plain data ----
const KM = {};
['13579-', '24680', 'QETUO=', 'WRYIP', 'ADGJL', 'SFHK;', 'ZCBM.', 'XVN,/'].forEach((s, r) => s.split('').forEach((c, b) => { KM[c] = [r, 1 << b]; }));
KM['\r'] = [8, 16]; KM[' '] = [9, 2];
const boot = rom => { const mz = new MZ80K({ monitor: rom, seed: 7 }); mz.autoTape = false; mz.run(2e6); return mz; };
// call an entry from 1300h with registers; true when it came back
const call = (mz, addr, regs, maxT) => {
  const c = mz.cpu; [0xCD, addr & 255, addr >> 8, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1300 + i] = b; });
  Object.assign(c, regs || {}); c.pc = 0x1300; c.sp = 0x10F0; c.halted = false;
  const t0 = c.t; while (c.t - t0 < (maxT || 2e6) && c.pc !== 0x1303) mz.run(200);
  return c.pc === 0x1303;
};
const press = (mz, k, shift) => { if (shift) mz.key(8, 1, 1); mz.run(3e4); mz.key(k[0], k[1], 1); mz.run(1.2e5); mz.key(k[0], k[1], 0); if (shift) mz.key(8, 1, 0); mz.run(1.2e5); };
const type = (mz, s) => { for (const ch of s) press(mz, KM[ch]); };
const row = (mz, y) => Array.from(mz.vram.subarray(y * 40, y * 40 + 40));
const xy = mz => [mz.ram[0x1171], mz.ram[0x1172]];

const P = {
  // every code 20h-FFh through PRNT at the home position: the display code it shows
  prntTable(rom) { const mz = boot(rom), t = []; for (let a = 0x20; a < 0x100; a++) { call(mz, 0x12, { a: 0x15 }); mz.vram[0] = 0xEE; call(mz, 0x12, { a }); t.push(mz.vram[0]); } return t; },
  // the controls 0Dh, 11h-16h (and the codes PRNT ignores) from column 1 row 1: where the cursor goes, what is cleared
  controls(rom) {
    const out = [];
    for (let code = 0; code < 0x20; code++) {
      const mz = boot(rom); for (const a of [0x16, 0x41, 0x42, 0x0D, 0x43]) call(mz, 0x12, { a });
      call(mz, 0x12, { a: code }); out.push([code, ...xy(mz), mz.vram[0], mz.vram[1], mz.vram[40]]);
    }
    return out;
  },
  tabs(rom) { const mz = boot(rom), r = []; for (const x of [0, 1, 9, 10, 11, 19, 25, 29, 30, 35, 39]) { mz.ram[0x1171] = x; mz.ram[0x1194] = x; mz.ram[0x1172] = 2; call(mz, 0x0F); r.push(xy(mz).join('/')); } return r; },
  // a line printed at the bottom row scrolls the screen
  scroll(rom) { const mz = boot(rom); call(mz, 0x12, { a: 0x16 }); call(mz, 0x12, { a: 0x41 }); mz.ram[0x1171] = 0; mz.ram[0x1172] = 24; call(mz, 0x12, { a: 0x42 }); call(mz, 0x12, { a: 0x0D }); return [row(mz, 23)[0], row(mz, 24)[0], ...xy(mz), mz.vram[0]]; },
  msg(rom) {
    const r = [];
    for (const e of [0x15, 0x18]) {
      const mz = boot(rom); call(mz, 0x12, { a: 0x16 }); [0x41, 0x11, 0x42, 0x16, 0x43, 0x0D, 0x44, 0x0D].forEach((b, i) => { mz.ram[0x1400 + i] = b; });
      call(mz, e, { d: 0x14, e: 0 }); r.push([...xy(mz), ...row(mz, 0).slice(0, 6), mz.cpu.d, mz.cpu.e]);
    }
    return r;
  },
  // every key (and with SHIFT) through GETKY; none -> 0
  getky(rom) {
    const mz = boot(rom), r = [];
    for (const sh of [0, 1]) for (let rw = 0; rw < 10; rw++) for (let b = 0; b < 8; b++) {
      if (rw === 8 && b === 0) continue;
      mz.keys.fill(0); if (sh) mz.key(8, 1, 1); mz.key(rw, 1 << b, 1); mz.run(4e4); call(mz, 0x1B, { a: 0x55 }); r.push(mz.cpu.a);
    }
    mz.keys.fill(0); call(mz, 0x1B, { a: 0x55 }); r.push(mz.cpu.a);
    return r;
  },
  brkey(rom) {
    const mz = boot(rom), r = [];
    for (const ks of [[], [[9, 8]], [[8, 1]], [[8, 1], [9, 8]]]) { mz.keys.fill(0); ks.forEach(k => mz.key(k[0], k[1], 1)); call(mz, 0x1E, { a: 0x55 }); r.push((mz.cpu.f & 0x40) ? 'Z' : 'NZ'); }
    return r;
  },
  // GETL on a line with the prompt: what lands in the buffer, where the cursor ends
  getl(rom, keys) {
    const mz = boot(rom), c = mz.cpu; [0xCD, 3, 0, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1300 + i] = b; });
    c.d = 0x14; c.e = 0; c.pc = 0x1300; c.sp = 0x10F0; mz.ram.fill(0xEE, 0x1400, 0x1460); mz.run(4e5);
    keys(mz); mz.run(4e5);
    return [c.pc === 0x1303, ...xy(mz), ...Array.from(mz.ram.subarray(0x1400, 0x1430))];
  },
  // LOAD from the tape: the state the file is started in
  load(rom, file, until) {
    const mz = boot(rom), c = mz.cpu; type(mz, 'LOAD\r'); mz.run(5e5);
    const play = /PLAY/.test(mz.screenText());
    mz.tape.load(file);
    let hit = null; const os = c.step.bind(c);
    c.step = function () { os(); if (!hit && c.pc === until) hit = { sp: c.sp, iff: c.iff1, t: c.t }; };
    const t0 = c.t; while (!hit && c.t - t0 < 2e6 * 200) mz.run(2e4);
    return { play, hit: !!hit, sp: hit && hit.sp, iff: hit && hit.iff, sec: hit ? Math.round((hit.t - t0) / 2e6) : null, screen: mz.screenText(), mz, j1038: mz.ram[0x1038] };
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
    const t0 = c.t; while (c.pc !== 0x1308 && c.t - t0 < 2e6 * 80) mz.run(1e4);
    const runs = [], highs = { S: [], L: [] };
    for (let i = 0; i + 1 < ev.length; i++) if (ev[i][1] && !ev[i + 1][1]) {
      const hi = ev[i + 1][0] - ev[i][0], k = hi > 710 ? 'L' : 'S'; highs[k].push(hi);
      const last = runs[runs.length - 1]; if (last && last[0] === k) last[1]++; else runs.push([k, 1]);
    }
    return { done: c.pc === 0x1308, saved: saved && Array.from(saved), runs: runs.map(r => r.join('')).join(' '), highs, af: [mz.ram[0x10EF], mz.ram[0x10EE] & 0x41, mz.ram[0x10ED], mz.ram[0x10EC] & 0x41] };
  },
  // entries run one after another on a tape holding a 4-byte file (and its memory), with the tape's RDATA spoiled
  //   (0) in the given seconds, or SHIFT + BREAK held: A and the Z / C flags after each
  tapeCalls(rom, entries, opt) {
    opt = opt || {};
    const mz = boot(rom), c = mz.cpu, code = [];
    for (const e of entries) code.push(0xCD, e, 0, 0xF5);
    code.push(0x18, 0xFE); code.forEach((v, i) => { mz.ram[0x1300 + i] = v; });
    const f = mkMZT('E', 0x2000, [1, 2, 3, 4]);
    if (opt.blank) mz.tape.blank(); else mz.tape.load(f);
    mz.ram.set(f.subarray(0, 128), 0x10F0); mz.ram.set(opt.clear ? [0, 0, 0, 0] : [1, 2, 3, opt.diff ? 9 : 4], 0x2000);
    if (opt.spoil) { const o = mz.rdata.bind(mz); mz.rdata = t => opt.spoil(t / 2e6) ? 0 : o(t); }
    if (opt.brk) { mz.key(9, 8, 1); mz.key(8, 1, 1); }
    c.pc = 0x1300; c.sp = 0x10F0; const end = 0x1300 + code.length - 2;
    while (c.pc !== end && c.t < 2e6 * 90) mz.run(1e4);
    const r = []; for (let i = 0; i < entries.length; i++) { const sp = 0x10F0 - 2 * (i + 1); r.push(hex(mz.ram[sp + 1]) + ((mz.ram[sp] & 0x40) ? ' Z' : ' NZ') + ((mz.ram[sp] & 1) ? ' C' : ' NC')); }
    return { done: c.pc === end, r, motor: mz.motor, mem: Array.from(mz.ram.subarray(0x2000, 0x2004)).join() };
  },
  // a sound entry (with DE -> the notes at 1400h, or registers): the writes to E004h-E008h, as [ms from the call, port, value]
  sound(rom, entry, regs, notes, pre) {
    const mz = boot(rom), c = mz.cpu;
    if (pre) pre(mz);
    if (notes) { notes.split('').forEach((ch, i) => { mz.ram[0x1400 + i] = ch.charCodeAt(0); }); mz.ram[0x1400 + notes.length] = 0x0D; }
    [0xCD, entry, 0, 0xF5, 0x18, 0xFE].forEach((v, i) => { mz.ram[0x1300 + i] = v; }); Object.assign(c, regs || {}); c.pc = 0x1300; c.sp = 0x10F0;
    const log = [], ow = mz.ioWrite.bind(mz), t0 = c.t;
    mz.ioWrite = (r, v) => { if (r >= 4 && r <= 8) log.push([(c.t - t0) / 2000, r, v]); ow(r, v); };
    while (c.pc !== 0x1304 && c.t - t0 < 2e6 * 10) mz.run(1e3);
    return { done: c.pc === 0x1304, log, ms: (c.t - t0) / 2000, a: mz.ram[0x10EF], f: mz.ram[0x10EE] };
  },
};
const SOUNDS = {
  'BELL': [0x3E],
  'MELDY C3 R3 #C': [0x30, { d: 0x14, e: 0 }, 'C3R3#C'],
  'MELDY lower C, higher A, B (length 0)': [0x30, { d: 0x14, e: 0 }, '\xCFC0\xD7A0B0'],
  'MELDY all the notes': [0x30, { d: 0x14, e: 0 }, 'C0#CD#DEF#FG#GA#AB#B#E'],
  'XTEMP 7, MELDY C0': [0x30, { d: 0x14, e: 0 }, 'C0', mz => { [0x3E, 7, 0xCD, 0x41, 0, 0x18, 0xFE].forEach((v, i) => { mz.ram[0x1500 + i] = v; }); mz.cpu.pc = 0x1500; mz.cpu.sp = 0x10F0; mz.run(2e5); }],
  'MELDY, SHIFT + BREAK': [0x30, { d: 0x14, e: 0 }, 'C9', mz => { mz.key(9, 8, 1); mz.key(8, 1, 1); }],
  'MSTA (1234h at 11A1h)': [0x44, {}, null, mz => { mz.ram[0x11A1] = 0x34; mz.ram[0x11A2] = 0x12; }],
  'MSTP': [0x47],
};
// the writes grouped: [port=value ...] at each time, the times to 1 ms
const soundShape = r => { const g = []; for (const [t, p, v] of r.log) { const last = g[g.length - 1]; if (last && Math.abs(last.t - t) < 1) last.w.push(p + '=' + hex(v)); else g.push({ t, w: [p + '=' + hex(v)] }); } return g; };
const TAPECASES = {
  'RDINF RDDAT': [[0x27, 0x2A]],
  'RDDAT alone (the header\'s mark passed over, the body read)': [[0x2A], { clear: true }],
  'RDINF VERFY (same)': [[0x27, 0x2D]],
  'RDINF VERFY (different)': [[0x27, 0x2D], { diff: true }],
  'RDINF, SHIFT + BREAK': [[0x27], { brk: true }],
  'RDINF, the header\'s first copy spoilt': [[0x27], { spoil: s => s > 12.7 && s < 12.75 }],
  'RDINF, both copies spoilt': [[0x27], { spoil: s => (s > 12.7 && s < 12.75) || (s > 13.4 && s < 13.45) }],
  'WRINF, SHIFT + BREAK at RECORD.PLAY': [[0x21], { brk: true }],
};
const mkMZT = (name, load, body, exec) => {
  const h = new Uint8Array(128); h[0] = 1; (name + '\r').split('').forEach((c, i) => { h[1 + i] = c.charCodeAt(0); });
  exec = exec === undefined ? load : exec;
  h[0x12] = body.length & 255; h[0x13] = body.length >> 8; h[0x14] = load & 255; h[0x15] = load >> 8; h[0x16] = exec & 255; h[0x17] = exec >> 8;
  const m = new Uint8Array(128 + body.length); m.set(h); m.set(body, 128); return m;
};
const GETLS = {
  'AB CR': mz => type(mz, 'AB\r'),
  'ABC left left DEL CR': mz => { type(mz, 'ABC'); press(mz, [8, 8], 1); press(mz, [8, 8], 1); press(mz, [8, 2]); type(mz, '\r'); },
  'ABC left left INST CR': mz => { type(mz, 'ABC'); press(mz, [8, 8], 1); press(mz, [8, 8], 1); press(mz, [8, 2], 1); type(mz, '\r'); },
  'AB SHIFT+BREAK': mz => { type(mz, 'AB'); press(mz, [9, 8], 1); },
};

// ---- the player's monitor on its own (CI) ----
{
  const mz = boot(OWN), s = mz.screenText().split('\n');
  ok('starts: its name on the first row, the prompt * on the second', /MONITOR MZP-80K/.test(s[0]) && mz.vram[40] === 0x6B && mz.cpu.pc < 0x1000, JSON.stringify(s[0]));
  ok('interrupts off at the prompt, IM 1, 1038h = JP', !mz.cpu.iff1 && mz.cpu.im === 1 && mz.ram[0x1038] === 0xC3);
}
{
  const t = P.prntTable(OWN);
  ok('PRNT: A-Z, 0-9 as the display codes 01h-1Ah, 20h-29h', t[0x41 - 0x20] === 0x01 && t[0x5A - 0x20] === 0x1A && t[0x30 - 0x20] === 0x20 && t[0x39 - 0x20] === 0x29 && t[0] === 0);
  const c = P.controls(OWN);
  const at = code => c[code].slice(1, 3).join(',');
  ok('PRNT controls: CR, down, up, right, left, home, clear', at(0x0D) === '0,2' && at(0x11) === '1,2' && at(0x12) === '1,0' && at(0x13) === '2,1' && at(0x14) === '0,1' && at(0x15) === '0,0' && at(0x16) === '0,0' && c[0x16][3] === 0 && c[0x15][3] === 1,
    [0x0D, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16].map(at).join(' '));
  ok('PRNT ignores the other codes below 20h', c.filter(x => ![0x0D, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16].includes(x[0])).every(x => x[1] === 1 && x[2] === 1));
  ok('PRNTT: tabs at 10, 20, 30, a new line from 30', P.tabs(OWN).join(' ') === '10/2 10/2 10/2 20/2 20/2 20/2 30/2 30/2 0/3 0/3 0/3', P.tabs(OWN).join(' '));
  const sc = P.scroll(OWN);
  ok('a new line on the bottom row scrolls', sc[0] === 0x02 && sc[1] === 0 && sc[2] === 0 && sc[3] === 24, sc.map(hex).join(' '));
  const m = P.msg(OWN);
  ok('MSG obeys controls, MSGX shows them (11h -> C1h), DE kept', m[0][2] === 0x03 && m[1].slice(2, 7).join() === [0x01, 0xC1, 0x02, 0xC6, 0x03].join() && m[0][8] === 0x14 && m[1][9] === 0, m.map(x => x.map(hex).join(' ')).join(' | '));
  const k = P.getky(OWN);
  ok('GETKY: A -> 41h, SHIFT+1 -> 21h, CR -> 66h, none -> 0', k[4 * 8] === 0x41 && k[79] === 0x21 && k[8 * 8 + 4 - 1] === 0x66 && k[k.length - 1] === 0, [k[32], k[79], k[67], k[k.length - 1]].map(hex).join(' '));
  ok('BRKEY: Z only with SHIFT and BREAK', P.brkey(OWN).join(' ') === 'NZ NZ NZ Z', P.brkey(OWN).join(' '));
  const g = P.getl(OWN, GETLS['AB CR']);
  ok('GETL: the row as characters, the blanks at its end and a 41st byte 0Dh', g[0] && g.slice(3, 7).join() === [0x2A, 0x41, 0x42, 0x0D].join() && g[3 + 40] === 0x0D && g[3 + 41] === 0xEE, g.slice(3, 8).map(hex).join(' '));
  const gd = P.getl(OWN, GETLS['ABC left left DEL CR']), gi = P.getl(OWN, GETLS['ABC left left INST CR']), gb = P.getl(OWN, GETLS['AB SHIFT+BREAK']);
  ok('GETL: DEL, INST, SHIFT + BREAK', gd.slice(3, 7).map(hex).join(' ') === '2A 42 43 0D' && gi.slice(3, 8).map(hex).join(' ') === '2A 41 20 42 43' && gb.slice(3, 5).map(hex).join(' ') === '1B 0D',
    [gd, gi, gb].map(x => x.slice(3, 8).map(hex).join(' ')).join(' | '));
  const L = P.load(OWN, mkMZT('TESTPROG', 0x1200, [0x21, 0x90, 0xD1, 0x36, 0x0F, 0x18, 0xFE]), 0x1205);
  ok('LOAD: PLAY, then the file runs with SP = 10F0h, interrupts off', L.play && L.hit && L.sp === 0x10F0 && !L.iff && L.mz.vram[400] === 0x0F && /LOADING TESTPROG/.test(L.screen),
    L.hit ? 'SP ' + L.sp.toString(16) + ', ' + L.sec + ' s' : JSON.stringify(L.screen.split('\n').filter(x => x.trim())));
  {
    const mz = boot(OWN); type(mz, 'LOAD\r'); mz.run(5e5); press(mz, [9, 8], 1); mz.run(5e5);
    ok('LOAD: SHIFT + BREAK at PLAY goes back to the prompt', mz.cpu.pc < 0x1000 && mz.vram[mz.ram[0x1172] * 40] === 0x6B, JSON.stringify(mz.screenText().split('\n').filter(x => x.trim())));
  }
  {
    const mz = boot(OWN); [0x21, 0x91, 0xD1, 0x36, 0x05, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1300 + i] = b; });
    type(mz, 'GOTO'); press(mz, [1, 2], 1); type(mz, '1300\r'); mz.run(5e5);
    ok('GOTO$1300 runs from 1300h', mz.cpu.pc === 0x1305 && mz.vram[401] === 0x05, mz.cpu.pc.toString(16));
  }
  {
    const mz = boot(OWN); [0x3E, 0, 0x11, 0xBE, 0xA8, 0xCD, 0x33, 0, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1200 + i] = b; });
    mz.cpu.pc = 0x1200; mz.cpu.sp = 0x10F0; mz.run(2e6 * 5);
    [0xCD, 0x3B, 0, 0x18, 0xFE].forEach((b, i) => { mz.ram[0x1210 + i] = b; }); mz.cpu.pc = 0x1210; mz.run(2e5);
    ok('the clock: TIMST 43198 s AM, 4 s later TIMRD says PM', mz.cpu.a === 1 && mz.cpu.e + 256 * mz.cpu.d < 10, 'A ' + mz.cpu.a + ', ' + (mz.cpu.e + 256 * mz.cpu.d) + ' s');
  }
}

{
  const w = P.write(OWN);
  const want = Array.from(mkMZT('SAVED', 0x2000, [0xFF, 0x00, 0x81, 0x55]));
  ok('WRINF + WRDAT: the deck gets the same file', w.done && !!w.saved && w.saved.length === want.length && w.saved.every((v, i) => (i >= 0x18 && i < 128) || v === want[i]));
  ok('WRINF + WRDAT: leader 22000 short, mark 40 long 40 short; body 11000, 20 / 20; each block twice', /^S22000 L40 S40 L2 /.test(w.runs) && /S11000 L20 S20 L/.test(w.runs) && (w.runs.match(/S256/g) || []).length === 2, w.runs.slice(0, 40));
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  ok('the pulses: short high about 480 T, long about 940 T', Math.abs(avg(w.highs.S) - 480) < 20 && Math.abs(avg(w.highs.L) - 940) < 20, avg(w.highs.S).toFixed(0) + ' / ' + avg(w.highs.L).toFixed(0));
  ok('WRINF / WRDAT: NZ, NC', w.af[1] === 0 && w.af[3] === 0, w.af.map(hex).join(' '));
  const want2 = {
    'RDINF RDDAT': '00 Z NC|00 Z NC', 'RDDAT alone (the header\'s mark passed over, the body read)': '00 Z NC', 'RDINF VERFY (same)': '00 Z NC|00 Z NC', 'RDINF VERFY (different)': '00 Z NC|01 NZ C',
    'RDINF, SHIFT + BREAK': '02 Z C', 'RDINF, the header\'s first copy spoilt': '00 Z NC', 'RDINF, both copies spoilt': '01 Z C', 'WRINF, SHIFT + BREAK at RECORD.PLAY': '00 Z C',
  };
  for (const [n, [e, o]] of Object.entries(TAPECASES)) {
    const r = P.tapeCalls(OWN, e, Object.assign({ blank: /^WR/.test(n) }, o));
    ok('tape: ' + n + ' -> A / flags ' + want2[n], r.done && r.r.join('|') === want2[n] && !r.motor && (!e.includes(0x2A) || r.mem === '1,2,3,4'), r.r.join('|') + (r.motor ? ' (motor left on)' : '') + ' ' + r.mem);
  }
}

{
  const shape = n => { const [e, r, notes, pre] = SOUNDS[n]; return soundShape(P.sound(OWN, e, r, notes, pre)); };
  const fmt = g => g.map(x => x.t.toFixed(0) + ':' + x.w.join(',')).join(' ');
  let g = shape('BELL');
  ok('BELL: 1137 (880 Hz) for about 91 ms', g.length === 2 && g[0].w.join() === '4=71,4=04,8=01' && Math.abs(g[1].t - 90.8) < 1 && g[1].w.join() === '7=34,8=00', fmt(g));
  g = shape('MELDY C3 R3 #C');
  ok('MELDY: C (EEEh) length 3 = 941 ms at tempo 4, a rest, C# (E18h), silence at the end', g.length === 4 && g[0].w.join() === '4=EE,4=0E,8=01' && g[1].w.join() === '7=34,8=00' && g[2].w.join() === '4=18,4=0E,8=01' && Math.abs(g[1].t - g[0].t - 941) < 2 && Math.abs(g[3].t - g[2].t - 941) < 2, fmt(g));
  g = shape('MELDY lower C, higher A, B (length 0)');
  ok('MELDY: CFh = an octave lower, D7h higher (for that note), length 0 = 235 ms', g.length === 4 && g[0].w.join() === '4=DC,4=1D,8=01' && g[1].w.slice(0, 2).join() === '4=71,4=04' && g[2].w.slice(0, 2).join() === '4=EA,4=07' && Math.abs(g[1].t - g[0].t - 235) < 2, fmt(g));
  g = shape('XTEMP 7, MELDY C0');
  ok('XTEMP 7: length 0 = 59 ms', g.length === 2 && Math.abs(g[1].t - g[0].t - 59) < 2, fmt(g));
  const b = P.sound(OWN, ...SOUNDS['MELDY, SHIFT + BREAK']);
  ok('MELDY: SHIFT + BREAK stops it at once, C', b.done && b.ms < 2 && (b.f & 1), b.ms.toFixed(1) + ' ms, F ' + hex(b.f));
  g = shape('MSTA (1234h at 11A1h)');
  ok('MSTA sounds the count at 11A1h, MSTP stops', g.map(x => x.w.join()).join() === '4=34,4=12,8=01' && shape('MSTP').map(x => x.w.join()).join() === '7=34,8=00', fmt(g));
}

// ---- against SP-1002 (only with the user's ROM) ----
const dir = path.join(__dirname, '..', 'rom80k');
const sp = (fs.existsSync(dir) ? fs.readdirSync(dir) : []).map(f => path.join(dir, f)).filter(f => fs.statSync(f).size === 4096)
  .map(f => fs.readFileSync(f)).find(b => { const mz = boot(b); return /SP-1002/.test(mz.screenText()); });
if (!sp) console.log('skip: no SP-1002 in rom80k/ (the comparison with it)');
else {
  const same = (name, a, b) => { const x = JSON.stringify(a), y = JSON.stringify(b); let info = ''; if (x !== y) { const i = [...x].findIndex((ch, k) => ch !== y[k]); info = 'own ' + x.slice(Math.max(0, i - 30), i + 30) + ' / SP-1002 ' + y.slice(Math.max(0, i - 30), i + 30); } ok('as SP-1002: ' + name, x === y, info); };
  same('PRNT, every code 20h-FFh', P.prntTable(OWN), P.prntTable(sp));
  same('PRNT controls (cursor, clearing)', P.controls(OWN).map(x => x.slice(0, 3)), P.controls(sp).map(x => x.slice(0, 3)));
  same('PRNTT', P.tabs(OWN), P.tabs(sp));
  same('scrolling', P.scroll(OWN), P.scroll(sp));
  same('MSG / MSGX', P.msg(OWN).map(x => x.slice(0, 8)), P.msg(sp).map(x => x.slice(0, 8)));
  same('GETKY, every key', P.getky(OWN), P.getky(sp));
  same('BRKEY', P.brkey(OWN), P.brkey(sp));
  for (const [n, k] of Object.entries(GETLS)) if (n !== 'AB SHIFT+BREAK') same('GETL ' + n, P.getl(OWN, k), P.getl(sp, k));
  same('GETL AB SHIFT+BREAK', P.getl(OWN, GETLS['AB SHIFT+BREAK']).slice(0, 5), P.getl(sp, GETLS['AB SHIFT+BREAK']).slice(0, 5));
  const f = mkMZT('TESTPROG', 0x1200, [0x21, 0x90, 0xD1, 0x36, 0x0F, 0x18, 0xFE]);
  const a = P.load(OWN, f, 0x1205), b = P.load(sp, f, 0x1205);
  same('LOAD: PLAY, SP, interrupts, 1038h', [a.play, a.sp, a.iff, a.j1038], [b.play, b.sp, b.iff, b.j1038]);
  ok('as SP-1002: LOAD takes as long (within 1 s)', a.sec !== null && Math.abs(a.sec - b.sec) <= 1, a.sec + ' / ' + b.sec + ' s');
  const wo = P.write(OWN), ws = P.write(sp);
  same('WRINF + WRDAT: the file, the pulse runs, the flags', [wo.saved, wo.runs, wo.af[1], wo.af[3]], [ws.saved, ws.runs, ws.af[1], ws.af[3]]);
  for (const [n, [e, o]] of Object.entries(TAPECASES)) {
    const opt = Object.assign({ blank: /^WR/.test(n) }, o);
    const a = P.tapeCalls(OWN, e, opt), b = P.tapeCalls(sp, e, opt);
    same('tape: ' + n, [a.done, a.r, a.motor, a.mem], [b.done, b.r, b.motor, b.mem]);
  }
  for (const [n, [e, r, notes, pre]] of Object.entries(SOUNDS)) {
    const a = soundShape(P.sound(OWN, e, r, notes, pre)), b = soundShape(P.sound(sp, e, r, notes, pre));
    // the same writes; times within 1 ms (a note's length) -- the first write may be up to a TEMPO change later
    const w = x => x.map(y => y.w.join()).join(' '), d = x => x.map((y, i) => i ? y.t - x[i - 1].t : 0);
    ok('as SP-1002: sound ' + n, w(a) === w(b) && d(a).every((v, i) => Math.abs(v - d(b)[i]) < 1), w(a) === w(b) ? d(a).map(v => v.toFixed(1)).join(' ') + ' / ' + d(b).map(v => v.toFixed(1)).join(' ') : w(a) + ' / ' + w(b));
  }
  const game = process.env.MZ80K_GAME;
  if (!game) console.log('skip: MZ80K_GAME not set (a game to load and compare)');
  else {
    const g = fs.readFileSync(game), exec = g[0x16] | g[0x17] << 8;
    const shot = rom => { const r = P.load(rom, g, exec); if (r.hit) r.mz.run(2e6 * 3); return [r.hit, r.sp, r.iff, Array.from(r.mz.vram)]; };
    same('the game ' + path.basename(game) + ': loaded, started, the screen 3 s later', shot(OWN), shot(sp));
  }
}
console.log(bad ? 'FAILED: ' + bad : 'mon80k: all OK');
process.exit(bad ? 1 : 0);
