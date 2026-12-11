// mz700_test.js -- the MZ-700 core (web/js/mz700.js, 2026-12-10).
//   Without ROMs (CI): a small monitor of the test's own checks the clock (3.579545 MHz), the memory map (4 KB V-RAM:
//   characters and colours), the interrupt mask (8255 C bit 2), the line counter (counter 1 at CPU / 228), E008h (TEMPO
//   and the horizontal blanking), and the screen (colours, the second character set, the green monitor).
//   Keys and tape: the 700 key table (keymap.js MZKEYS700), its pulses on RDATA, a file written on WDATA comes back.
//   With the user's ROMs in rom700/ (not distributed; a 4 KB monitor ROM and a 4 KB character ROM): the monitor starts and
//   shows its prompt, L (typed through the key table) loads an MZT and runs it, WRINF + WRDAT write the same file back,
//   the bell is about 880 Hz and MELODY plays its notes at their pitch (A = 440 Hz).
//   The speaker (no ROM): counter 0 at CPU / 4 through the gate E008h bit 0.
//   node test/mz700_test.js
'use strict';
const fs = require('fs'), path = require('path');
const { MZ700 } = require('../web/js/mz700.js');
const { MZ80K } = require('../web/js/mz80k.js');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info !== undefined ? '  ' + info : '')); if (!c) bad++; };

// ---- the test's own monitor: the 80K test's, with the clock of the MZ-700 (counter 1 counts lines) ----
const rom = new Uint8Array(4096).fill(0xff);
const put = (a, bytes) => bytes.forEach((b, i) => { rom[a + i] = b; });
put(0x0000, [
  0x31, 0xF0, 0x10,             // LD SP,10F0h
  0xED, 0x56,                   // IM 1
  0x21, 0x03, 0xE0,             // LD HL,E003h
  0x36, 0x8A,                   // LD (HL),8Ah   8255 mode
  0x36, 0x01,                   // LD (HL),01h   PC0 = 1 (V-GATE)
  0xAF, 0x32, 0x00, 0x10,       // XOR A / LD (1000h),A
  0x3E, 0x74, 0x32, 0x07, 0xE0, // LD A,74h / LD (E007h),A   counter 1: mode 2, both bytes
  0x21, 0x05, 0xE0,             // LD HL,E005h
  0x36, 0x9D, 0x36, 0x00,       // count 157 (lines: 15699 / 157 = 100 Hz)
  0x3E, 0xB0, 0x32, 0x07, 0xE0, // LD A,B0h / LD (E007h),A   counter 2: mode 0
  0x21, 0x06, 0xE0,             // LD HL,E006h
  0x36, 0x01, 0x36, 0x00,       // count 1
  0xFB,                         // EI
  // 0029h loop:
  0x18, 0xFE,                   // JR $
]);
put(0x0038, [
  0xF5,                         // PUSH AF
  0x3A, 0x00, 0x10, 0x3C, 0x32, 0x00, 0x10,   // LD A,(1000h) / INC A / LD (1000h),A
  0x3E, 0x01, 0x32, 0x06, 0xE0, // LD A,1 / LD (E006h),A
  0xAF, 0x32, 0x06, 0xE0,       // XOR A / LD (E006h),A
  0xF1, 0xFB, 0xED, 0x4D,       // POP AF / EI / RETI
]);
{
  const mz = new MZ700({ monitor: rom, seed: 5 });
  ok('3.579545 MHz, an MZ80K underneath', mz.cpuHz === 3579545 && MZ700.CPU_HZ === 3579545 && mz instanceof MZ80K && mz.model === 'mz700');
  mz.run(MZ700.CPU_HZ / 2);
  ok('INTMSK = 0: no interrupt', mz.ram[0x1000] === 0, mz.ram[0x1000]);
  mz.cpu.m.wr(0xE003, 0x05);   // PC2 = 1
  mz.run(MZ700.CPU_HZ / 2);
  const n = mz.ram[0x1000];
  ok('INTMSK = 1: counter 1 counts lines (CPU / 228): OUT1 at 100 Hz, the interrupt every second one', n >= 24 && n <= 26, n + ' in 0.5 s');
  mz.cpu.m.wr(0xE003, 0x04); const n2 = mz.ram[0x1000]; mz.run(MZ700.CPU_HZ / 4);
  ok('INTMSK back to 0: no more', mz.ram[0x1000] - n2 <= 1, mz.ram[0x1000] - n2);
  // memory
  ok('ROM is not written, RAM is', (() => { mz.cpu.m.wr(0x10, 0); mz.cpu.m.wr(0x2000, 0x5a); return mz.cpu.m.rd(0x10) === rom[0x10] && mz.ram[0x2000] === 0x5a; })());
  mz.cpu.m.wr(0xD401, 0x77); mz.cpu.m.wr(0xDC01, 0x42);
  ok('V-RAM: 2 KB of characters at D000h, 2 KB of colours at D800h', mz.vram[0x401] === 0x77 && mz.vram[0xC01] === 0x42 && mz.cpu.m.rd(0xD401) === 0x77 && mz.cpu.m.rd(0xDC01) === 0x42);
  ok('nothing above E008h', mz.cpu.m.rd(0xE009) === 0xff && mz.cpu.m.rd(0xF000) === 0xff);
  // E008h: TEMPO in bit 0, the horizontal blanking in bit 7 (1 for 160 of 228 T); port C bit 7 the vertical
  let hb = 0, vb = 0, N = 0, joy = 0x1e; const tempo = new Set(), t0 = mz.cpu.t;
  for (let k = 0; k < 4000; k++) { mz.cpu.t = t0 + k * 997; const e = mz.cpu.m.rd(0xE008); N++; joy &= e & 0x1e; if (e & 0x80) hb++; tempo.add(e & 1); if (!(mz.cpu.m.rd(0xE002) & 0x80)) vb++; }
  mz.cpu.t = t0;
  ok('E008h bit 7: a line is drawn 160 / 228 of the time', Math.abs(hb / N - 160 / 228) < 0.03, (hb / N).toFixed(3));
  ok('port C bit 7: vertical blanking 62 / 262 of the time', Math.abs(vb / N - 62 / 262) < 0.03, (vb / N).toFixed(3));
  ok('TEMPO changes', tempo.size === 2);
  // bits 1-4: the joystick port, empty (1).  A game that finds them 0 takes it for an MZ-1X03 and reads no keys (Baryon)
  ok('E008h bits 1-4: no joystick plugged in (1)', joy === 0x1e, joy.toString(16));
  // the screen
  const cg = new Uint8Array(4096);
  cg.fill(0xF0, 8, 16);               // character 1: the left half
  cg.fill(0x0F, 0x100 * 8 + 8, 0x100 * 8 + 16);   // character 101h (second set): the right half
  const m2 = new MZ700({ monitor: rom, cg, seed: 3 }); m2.run(1000);
  ok('power on: the colours are white on blue', m2.vram.subarray(0x800).every(v => v === 0x71));
  m2.vram.fill(0, 0, 0x800);
  m2.vram[0] = 1; m2.vram[0x800] = 0x42;   // green (4) dots on red (2)
  m2.vram[1] = 1; m2.vram[0x801] = 0xF1;   // second set; white on blue
  const px = new Uint32Array(640 * 400), C = MZ700.COLOR;
  m2.render400(px, null, 'color');
  ok('colour byte: dots in bits 6-4, background in bits 2-0', px[0] === C[4] && px[7] === C[4] && px[8] === C[2] && px[15 * 640 + 9] === C[2]);
  ok('colour byte bit 7: the second character set', px[16] === C[1] && px[16 + 8] === C[7] && px[16 * 640 + 16 + 8] === C[1]);
  ok('the other places: the background (blue)', px[2 * 16] === C[1] && px[399 * 640 + 639] === C[1]);
  m2.render400(px, null, 'green');
  const G = MZ700.GREEN, lum = v => (v >> 8) & 255;
  ok('green monitor: levels of green (white brightest, black stays black)', px[0] === G[4] && G[0] === 0xff000000 && G.every(v => lum(v) <= lum(G[7])) && lum(G[4]) > lum(G[2]), px[0].toString(16));
  m2.vram[0] = 0x01; m2.vram[0x800] = 0x71; m2.vram[1] = 0x01; m2.vram[0x801] = 0xF1;
  ok('screen text: the first set only', m2.screenText().startsWith('A.\n'));
  m2.cpu.m.wr(0xE003, 0x00); m2.render400(px, null, 'color');
  ok('V-GATE low: black', px.every(v => v === 0xff000000));
  // without a character ROM: the player's font, in the colours
  const m3 = new MZ700({ monitor: rom, seed: 3 }); m3.run(1000);
  const f16 = new Uint16Array(256 * 16); for (let r = 0; r < 16; r++) f16[0x41 * 16 + r] = 0xff00;
  m3.vram[0] = 0x01; m3.vram[0x800] = 0x60;   // A, yellow on black
  m3.render400(px, { f16 }, 'color');
  ok('no character ROM: display code 01h drawn as the font\'s A', px[0] === C[6] && px[7] === C[6] && px[8] === C[0]);
}

{ // bank switching: OUT E0h-E6h run by the CPU (a program at 1200h; each OUT then HALT, the test looks between)
  const mz = new MZ700({ monitor: rom, seed: 4 }); mz.run(1000);
  const r = a => mz.cpu.m.rd(a), w = (a, v) => mz.cpu.m.wr(a, v);
  const out = (port) => { [0xD3, port, 0x76].forEach((b, i) => { mz.ram[0x1200 + i] = b; }); mz.cpu.pc = 0x1200; mz.cpu.halted = false; mz.cpu.iff1 = mz.cpu.iff2 = false; mz.run(100); };
  w(0x0010, 0xAB);
  ok('a write to 0000h-0FFFh goes to the RAM under the ROM', r(0x0010) === rom[0x10] && mz.ram[0x10] === 0xAB);
  out(0xE0);
  ok('OUT E0h: 0000h-0FFFh is RAM', r(0x0010) === 0xAB && r(0xD000) === mz.vram[0]);
  out(0xE1);
  w(0xD005, 0x11); w(0xE002, 0x22); w(0xFFF0, 0x33);
  ok('OUT E1h: D000h-FFFFh is RAM (the V-RAM and the 8255 are not touched)', r(0xD005) === 0x11 && mz.ram[0xE002] === 0x22 && r(0xFFF0) === 0x33 && mz.vram[5] !== 0x11);
  out(0xE5);
  ok('OUT E5h: D000h-FFFFh locked (FFh, not written)', r(0xD005) === 0xff && (w(0xD005, 0x44), mz.ram[0xD005] === 0x11));
  out(0xE3);
  ok('locked: OUT E3h does nothing', (out(0xE6), r(0xD005) === 0x11));
  out(0xE3);
  ok('OUT E6h unlocks (RAM again); OUT E3h: the V-RAM and the I/O again', r(0xD005) === mz.vram[5] && r(0xE009) === 0xff);
  out(0xE2);
  ok('OUT E2h: the ROM again', r(0x0010) === rom[0x10]);
  out(0xE0); out(0xE1); out(0xE5); out(0xE4);
  ok('OUT E4h: all as at power on', r(0x0010) === rom[0x10] && r(0xD005) === mz.vram[5] && !mz.lock);
  out(0xE0); out(0xE1); mz.reset();
  ok('RESET: the ROM and the V-RAM back', r(0x0010) === rom[0x10] && r(0xD005) === mz.vram[5] && mz.cpu.pc === 0);
}

// ---- keys and tape (no ROM): the 700's key table, its pulses on RDATA, a file written on WDATA ----
const { Tape } = require('../web/js/tape.js');
const { MZKEYS700 } = require('../web/js/keymap.js');
const mkMZT = (name, load, body) => {
  const h = new Uint8Array(128); h[0] = 1; (name + '\r').split('').forEach((c, i) => { h[1 + i] = c.charCodeAt(0); });
  h[0x12] = body.length & 255; h[0x13] = body.length >> 8; h[0x14] = load & 255; h[0x15] = load >> 8; h[0x16] = load & 255; h[0x17] = load >> 8;
  const m = new Uint8Array(128 + body.length); m.set(h); m.set(body, 128); return m;
};
{
  const K = MZKEYS700.K, N = MZKEYS700.NAMES;
  const named = Object.entries(K).every(([c, k]) => k[0] < 10 && k[1] < 8 && N[k[0]][k[1]]);
  ok('key table: every PC key lands on a named MZ-700 key (rows 0-9)', named && N.length === 10);
  ok('key table: cursor keys are the 700\'s own (row 7), SHIFT row 8 bit 0, BREAK row 8 bit 7',
    N[K.ArrowUp[0]][K.ArrowUp[1]] === '↑' && N[K.ArrowLeft[0]][K.ArrowLeft[1]] === '←' && N[K.ArrowDown[0]][K.ArrowDown[1]] === '↓' && N[K.ArrowRight[0]][K.ArrowRight[1]] === '→'
    && MZKEYS700.SHIFT.join() === '8,0' && N[K.Escape[0]][K.Escape[1]] === 'BREAK');
  ok('key table: letters, digits, SPACE, Z X', N[K.KeyA[0]][K.KeyA[1]] === 'A' && N[K.KeyQ[0]][K.KeyQ[1]] === 'Q' && N[K.Digit1[0]][K.Digit1[1]] === '1'
    && N[K.Digit0[0]][K.Digit0[1]] === '0' && N[K.Space[0]][K.Space[1]] === 'SPACE' && N[K.KeyZ[0]][K.KeyZ[1]] === 'Z' && N[K.KeyX[0]][K.KeyX[1]] === 'X');
  ok('key table: characters for the English keyboard', Object.entries(MZKEYS700.CHAR).every(([c, k]) => !/[0-9]/.test(c) || N[k[0]][k[1]] === c));
}
const loop = new Uint8Array(4096).fill(0xff); loop.set([0x18, 0xFE]);   // JR $
{
  const mz = new MZ700({ monitor: loop, seed: 2 }), w = (a, v) => mz.cpu.m.wr(a, v), r = a => mz.cpu.m.rd(a);
  w(0xE003, 0x8A); mz.run(100);
  mz.tape.load(mkMZT('T', 0x1200, [1, 2, 3])); mz.run(100);
  ok('a cassette put in turns the motor on', !!(r(0xE002) & 0x10) && mz.tape.playing);
  mz.tape.rewind(); mz.tape.since = mz.cpu.t;
  const t0 = mz.cpu.t, hi = [];
  for (let k = 0; k < 3 * 1706; k += 10) { mz.cpu.t = t0 + k; hi.push((r(0xE002) >> 5) & 1); }
  const highs = hi.reduce((n, v) => n + v, 0) * 10;
  ok('RDATA: the leader\'s pulses are 816 T high in 1706 T', Math.abs(highs - 3 * 816) <= 40, highs + ' T high in 5118 T');
  ok('700 timing on this deck, the leader 22000 short', mz.tape.timing === Tape.TIMING_700 && mz.tape.track.total > 22000 * 1706);
}
{ // writing: the pulses of the 700 (816 / 1612 T high) on WDATA, header and body with the motor stopped between
  const mz = new MZ700({ monitor: loop, seed: 2 }), w = (a, v) => mz.cpu.m.wr(a, v);
  w(0xE003, 0x8A); mz.tape.blank(); mz.run(10);
  const file = mkMZT('SAVED', 0x2000, Array.from({ length: 300 }, (_, i) => (i * 13) & 255));
  let t = mz.cpu.t + 100;
  const pulse = (b) => { mz.cpu.t = t; w(0xE003, 0x03); t += b ? 1612 : 816; mz.cpu.t = t; w(0xE003, 0x02); t += b ? 1670 : 890; };
  const block = (d) => { let ones = 0; for (const v of d) { pulse(1); for (let k = 7; k >= 0; k--) { pulse((v >> k) & 1); ones += (v >> k) & 1; } }
    for (const v of [ones >> 8, ones & 255]) { pulse(1); for (let k = 7; k >= 0; k--) pulse((v >> k) & 1); } pulse(1); };
  const part = (gap, marks, d) => { for (let i = 0; i < gap; i++) pulse(0); for (let i = 0; i < marks; i++) pulse(1); for (let i = 0; i < marks; i++) pulse(0); pulse(1); block(d); for (let i = 0; i < 256; i++) pulse(0); block(d); };
  let saved = null; mz.tape.onsave = m => { saved = m; };
  part(11000, 40, file.subarray(0, 128));
  mz.cpu.t = t; w(0xE003, 0x06); w(0xE003, 0x07);
  t += 200000; mz.cpu.t = t; w(0xE003, 0x06); w(0xE003, 0x07);
  part(2750, 20, file.subarray(128));
  mz.cpu.t = t; w(0xE003, 0x06); w(0xE003, 0x07);
  ok('header + body written in the 700\'s pulses: the file is saved as it was', !!saved && saved.length === file.length && saved.every((v, i) => v === file[i]), saved && saved.length);
}
{ // the speaker: counter 0 runs at CPU / 4 (894.9 kHz): count 895 -> about 1 kHz
  const mz = new MZ700({ monitor: loop, seed: 2 }), w = (a, v) => mz.cpu.m.wr(a, v), ev = [];
  mz.onspeaker = (t, v) => ev.push([t, v]);
  w(0xE007, 0x36); w(0xE004, 895 & 255); w(0xE004, 895 >> 8); w(0xE008, 1); mz.run(MZ700.CPU_HZ / 10);
  const on = ev.filter(e => e[1] === 5).length;
  ok('speaker: counter 0 at CPU / 4, count 895 = 1 kHz', on >= 99 && on <= 101, on + ' in 0.1 s');
}
{ // a cassette put in before power on (the page's usual way): the machine starts its first file once the monitor is up,
  //   though the tape has been playing (in the first file's leader) since power on
  const mz = new MZ700({ monitor: loop, seed: 2 });
  mz.tape.load(mkMZT('BOOT', 0x1200, [0x3E, 0x42, 0x32, 0x00, 0x30, 0x18, 0xFE]));
  for (let i = 0; i < 10; i++) mz.run(MZ700.CPU_HZ / 10);   // (as the page runs it: frame by frame)
  ok('a cassette in at power on: its first file is started at 0.8 s', mz.started && mz.bootName === 'BOOT' && mz.ram[0x3000] === 0x42 && mz.cpu.pc === 0x1205, mz.bootName + ' pc ' + mz.cpu.pc.toString(16));
}

{ // a cassette opened while the monitor waits (the page puts it in, then starts it with bootTape before the machine runs
  //   again): the motor stays off and the tape stopped while the program runs.  It was taken as PLAY pressed after the
  //   start, so the tape ran on under the program (the page then ran at the tape's fast speed, without sound: SHOOTER,
  //   2026-12-10)
  const mz = new MZ700({ monitor: loop, seed: 2 });
  for (let i = 0; i < 10; i++) mz.run(MZ700.CPU_HZ / 10);
  mz.tape.load(mkMZT('BOOT', 0x1200, [0x3E, 0x42, 0x32, 0x00, 0x30, 0x3A, 0x02, 0xE0, 0x18, 0xFB]));   // (reads E002h for ever)
  const st = []; mz.tape.onchange = s => st.push(s);
  const booted = mz.bootTape();
  for (let i = 0; i < 20; i++) mz.run(MZ700.CPU_HZ / 10);
  ok('a cassette opened later and started: the motor off, the tape not played under the program', booted && mz.started && !mz.motor && !mz.tape.playing && !st.includes('play'), 'motor ' + mz.motor + ' playing ' + mz.tape.playing + ' ' + st.join());
}

// ---- with the user's ROMs ----
const dir = path.join(__dirname, '..', 'rom700');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).map(f => path.join(dir, f)).filter(f => fs.statSync(f).isFile()) : [];
const mons = files.filter(f => fs.statSync(f).size === 4096 && MZ80K.monitorKind(fs.readFileSync(f)) === '700');
const cgf = files.find(f => fs.statSync(f).size === 4096 && !mons.includes(f));
if (!mons.length) console.log('skip: no MZ-700 monitor ROM in rom700/');
for (const f of mons) {
  const name = path.basename(f);
  const mz = new MZ700({ monitor: fs.readFileSync(f), cg: cgf ? fs.readFileSync(cgf) : null });
  mz.run(MZ700.CPU_HZ * 1.5);
  const lines = mz.screenText().split('\n').filter(l => l.trim());
  const star = mz.vram.subarray(0, 1000).indexOf(0x6B);   // '*' in the display code
  ok(name + ': starts and shows its prompt (*) at the start of a line', lines.length >= 2 && star > 0 && star % 40 === 0 && mz.cpu.pc < 0x1000, JSON.stringify(lines) + ' * at ' + star);
  // L (the PC's L and Enter through the key table): asks for PLAY; then reads an MZT of the test's own and runs it
  const H = MZ700.CPU_HZ, press = code => { const k = MZKEYS700.K[code]; mz.key(k[0], 1 << k[1], 1); mz.run(H * 0.06); mz.key(k[0], 1 << k[1], 0); mz.run(H * 0.06); };
  ['KeyL', 'Enter'].forEach(press); mz.run(H * 0.5);
  ok(name + ': L (typed by the key table) asks for PLAY', /^\.L$/m.test(mz.screenText()) && /PLAY/.test(mz.screenText()), JSON.stringify(mz.screenText().split('\n').filter(l => l.trim())));
  mz.tape.load(mkMZT('TESTPROG', 0x1200, [0x21, 0x90, 0xD1, 0x36, 0x0F, 0x23, 0x36, 0x0B, 0x18, 0xFE]));
  for (let i = 0; i < 90 && mz.cpu.pc !== 0x1208; i++) mz.run(1e6);
  ok(name + ': L reads an MZT from the tape and runs it', mz.cpu.pc === 0x1208 && mz.vram[400] === 0x0F && mz.vram[401] === 0x0B, (mz.cpu.t / H).toFixed(1) + ' s');
  // WRINF (0021h) + WRDAT (0024h) onto a blank tape: the same file comes back
  const t3 = new MZ700({ monitor: fs.readFileSync(f) }); t3.run(H);
  const file = mkMZT('SAVED', 0x2000, Array.from({ length: 256 }, (_, i) => (i * 7) & 255));
  t3.ram.set(file.subarray(0, 128), 0x10F0); t3.ram.set(file.subarray(128), 0x2000);
  [0xCD, 0x21, 0, 0xCD, 0x24, 0, 0x18, 0xFE].forEach((v, i) => { t3.ram[0x1300 + i] = v; });
  t3.tape.blank(); t3.cpu.pc = 0x1300; t3.cpu.sp = 0x10F0;
  let saved = null; t3.tape.onsave = m => { saved = m; };
  for (let i = 0; i < 90 && t3.cpu.pc !== 0x1306; i++) t3.run(1e6);
  ok(name + ': SAVE (WRINF + WRDAT) writes the same file', !!saved && saved.length === file.length && saved.every((v, i) => i >= 0x18 && i < 128 || v === file[i]));
  // the bell (003Eh): count 1016 at CPU / 4 = about 880 Hz
  const t4 = new MZ700({ monitor: fs.readFileSync(f) }); t4.run(H); const ev = []; t4.onspeaker = (t, v) => ev.push([t, v]);
  [0xCD, 0x3E, 0, 0x18, 0xFE].forEach((v, i) => { t4.ram[0x1300 + i] = v; }); t4.cpu.pc = 0x1300; t4.cpu.sp = 0x10F0; t4.run(H);
  const hz = ev.length > 2 ? ev.filter(e => e[1] === 5).length / ((ev[ev.length - 1][0] - ev[0][0]) / H) : 0;
  ok(name + ': the bell sounds at about 880 Hz', Math.abs(hz - 880) < 15, hz.toFixed(0) + ' Hz');
  // MELODY (0030h) "CDEFGA": the notes at their pitch (C 262 Hz ... A 440 Hz: the clock is right), one after another by TEMPO
  const t5 = new MZ700({ monitor: fs.readFileSync(f) }); t5.run(H); const e5 = []; t5.onspeaker = (t, v) => { if (v === 5) e5.push(t); };
  'CDEFGA\r'.split('').forEach((c, i) => { t5.ram[0x1400 + i] = c.charCodeAt(0); });
  [0x11, 0x00, 0x14, 0xCD, 0x30, 0, 0x18, 0xFE].forEach((v, i) => { t5.ram[0x1300 + i] = v; }); t5.cpu.pc = 0x1300; t5.cpu.sp = 0x10F0;
  for (let i = 0; i < 20 && t5.cpu.pc !== 0x1306; i++) t5.run(H);
  const notes = []; let prev = 0;
  for (let i = 1; i < e5.length; i++) { const hz1 = H / (e5[i] - e5[i - 1]); if (!prev || Math.abs(hz1 - prev) / prev > 0.03) { if (i + 1 < e5.length && Math.abs(H / (e5[i + 1] - e5[i]) - hz1) / hz1 < 0.03) { notes.push(Math.round(hz1)); prev = hz1; } } }
  const want = [262, 294, 330, 349, 392, 440];
  ok(name + ': MELODY plays C D E F G A at their pitch and returns', t5.cpu.pc === 0x1306 && notes.length === 6 && notes.every((n, i) => Math.abs(n - want[i]) / want[i] < 0.02), notes.join(' ') + ' Hz, ' + (t5.cpu.t / H).toFixed(1) + ' s');
}
{ // the V-RAM wait: an access while a shown line is drawn waits for that line's blanking; none in the blanking
  const mz = new MZ700({ monitor: loop, seed: 2 }), w = (a, v) => mz.cpu.m.wr(a, v), r = a => mz.cpu.m.rd(a), hw = MZ700.HW;
  const at = (t, f) => { mz.cpu.t = t; f(); return mz.cpu.t - t; };
  const F = MZ700.FRAME_T * 10, L = hw.lineT;
  ok('V-RAM write in a line\'s dots waits until its blanking', at(F + 5 * L + 10, () => w(0xD000, 1)) === hw.hDrawT - 10 && at(F + 5 * L, () => w(0xD800, 0x71)) === hw.hDrawT);
  ok('V-RAM read waits the same', at(F + 199 * L + 100, () => r(0xD000)) === hw.hDrawT - 100);
  ok('the vertical blanking\'s lines wait the same (a real MZ-700, VWAIT700)', at(F + 230 * L + 10, () => w(0xD000, 1)) === hw.hDrawT - 10);
  ok('no wait in the horizontal blanking, or for the RAM; the ROM 1 T for a data read (not a fetch)', at(F + 5 * L + hw.hDrawT, () => w(0xD000, 1)) === 0 && at(F + 5 * L + 10, () => w(0x2000, 1)) === 0 && at(F + 5 * L + 10, () => { mz.cpu.inData = true; r(0x0100); mz.cpu.inData = false; }) === 1 && at(F + 5 * L + 10, () => r(0x0100)) === 0);
  const prog = new Uint8Array(4096).fill(0xff);   // LD HL,1000h; LD DE,D000h; LD BC,1000; LDIR; HALT
  prog.set([0x21, 0x00, 0x10, 0x11, 0x00, 0xD0, 0x01, 0xE8, 0x03, 0xED, 0xB0, 0x76]);
  const fill = vw => { const m = new MZ700({ monitor: prog, seed: 2, vramWait: vw }); m.run(1); const c = m.cpu; while (!c.halted) c.step(); return c.t; };
  const t0 = fill(false), t1 = fill(true);
  ok('LDIR of 1000 bytes into the V-RAM: about 3 times as long (a few bytes a line, in the 68 T blanking)', t0 < 22000 && t1 > 2.5 * t0, t0 + ' T -> ' + t1 + ' T');
}
console.log(bad ? 'FAILED: ' + bad : 'mz700: all OK');
process.exit(bad ? 1 : 0);
