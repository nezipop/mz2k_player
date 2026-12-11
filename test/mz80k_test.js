// mz80k_test.js -- the MZ-80K / MZ-1200 core (web/js/mz80k.js, 2026-12-10).
//   Without ROMs (CI): a small monitor of the test's own (bytes below) checks the memory map, the 8255 (key rows, V-GATE,
//   the vertical blanking, the cursor blink), the 8253 clock (counter 1 at 31.25 kHz -> counter 2 -> INT, IM 1), TEMPO,
//   and the screen (a test character ROM, and the player's own font without one); then the cassette deck (motor by
//   M-ON pulses, the 80K's pulse lengths, a file written on WDATA comes back as MZT) and the speaker (counter 0 + gate).
//   With the user's ROMs in rom80k/ (not distributed; any 4 KB monitor ROM file(s) and a 2 KB character ROM): the monitor
//   starts and shows its name, LOAD asks for PLAY, LOAD reads an MZT and runs it, WRINF + WRDAT write the same file
//   back, the bell is about 880 Hz, and its clock (TIMST / TIMRD) turns AM into PM by the interrupt.
//   node test/mz80k_test.js
'use strict';
const fs = require('fs'), path = require('path');
const { MZ80K } = require('../web/js/mz80k.js');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info !== undefined ? '  ' + info : '')); if (!c) bad++; };

// ---- the test's own monitor ----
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
  0x36, 0x04, 0x36, 0x00,       // count 4
  0x3E, 0xB0, 0x32, 0x07, 0xE0, // LD A,B0h / LD (E007h),A   counter 2: mode 0
  0x21, 0x06, 0xE0,             // LD HL,E006h
  0x36, 0x64, 0x36, 0x00,       // count 100
  0xFB,                         // EI
  // 0029h loop:
  0x3E, 0xF0, 0x32, 0x00, 0xE0, // LD A,F0h / LD (E000h),A   row 0
  0x3A, 0x01, 0xE0, 0x2F,       // LD A,(E001h) / CPL
  0x32, 0x00, 0xD0,             // LD (D000h),A
  0x18, 0xF2,                   // JR 0029h
]);
put(0x0038, [
  0xF5,                         // PUSH AF
  0x3A, 0x00, 0x10, 0x3C, 0x32, 0x00, 0x10,   // LD A,(1000h) / INC A / LD (1000h),A
  0x3E, 0x64, 0x32, 0x06, 0xE0, // LD A,100 / LD (E006h),A
  0xAF, 0x32, 0x06, 0xE0,       // XOR A / LD (E006h),A
  0xF1, 0xFB, 0xED, 0x4D,       // POP AF / EI / RETI
]);
const cg = new Uint8Array(2048); cg.fill(0xff, 8, 16);   // character 1: all dots; the rest blank
{
  const mz = new MZ80K({ monitor: rom, cg, seed: 5 });
  ok('2 MHz', mz.cpuHz === 2000000 && MZ80K.CPU_HZ === 2000000);
  mz.run(1e6);   // 0.5 s
  const n = mz.ram[0x1000];
  ok('clock interrupt: counter 2 every 100 x 4 / 31250 s (12.8 ms)', n >= 37 && n <= 41, n + ' in 0.5 s');
  mz.key(0, 4, true); mz.run(2000);
  ok('key row 0 bit 2 read on port B', mz.vram[0] === 4, mz.vram[0]);
  mz.key(0, 4, false); mz.key(1, 1, true); mz.run(2000);
  ok('another row is not seen', mz.vram[0] === 0, mz.vram[0]);
  ok('ROM is not written, RAM is', (() => { mz.cpu.m.wr(0x10, 0); mz.cpu.m.wr(0x2000, 0x5a); return mz.cpu.m.rd(0x10) === rom[0x10] && mz.ram[0x2000] === 0x5a; })());
  mz.cpu.m.wr(0xD401, 0x77);
  ok('V-RAM is 1 KB, seen again up to DFFFh', mz.vram[1] === 0x77 && mz.cpu.m.rd(0xDC01) === 0x77);
  ok('nothing above E008h', mz.cpu.m.rd(0xE009) === 0xff && mz.cpu.m.rd(0xF000) === 0xff);
  // port C: the vertical blanking (bit 7) is 0 for 62 of 262 lines; the cursor blink (bit 6) and TEMPO (E008h bit 0) change
  let blank = 0, n7 = 0, b6 = new Set(), tempo = new Set();
  const t0 = mz.cpu.t;
  for (let k = 0; k < 2000; k++) { mz.cpu.t = t0 + k * 997; const c = mz.cpu.m.rd(0xE002); n7++; if (!(c & 0x80)) blank++; b6.add(c & 0x40); tempo.add(mz.cpu.m.rd(0xE008) & 1); }
  mz.cpu.t = t0;
  ok('vertical blanking 62 / 262 of the time', Math.abs(blank / n7 - 62 / 262) < 0.03, (blank / n7).toFixed(3));
  ok('cursor blink and TEMPO change', b6.size === 2 && tempo.size === 2);
  // the screen
  mz.vram.fill(0); mz.vram[0] = 1; mz.vram[41] = 1;
  const px = new Uint32Array(640 * 400);
  mz.render400(px, null, 'green');
  ok('character ROM: character 1 at row 0 column 0 is drawn 16 x 16', px[0] === 0xff33ff66 && px[15 * 640 + 15] === 0xff33ff66 && px[16] === 0xff000000 && px[16 * 640] === 0xff000000);
  ok('row 1 column 1', px[16 * 640 + 16] === 0xff33ff66 && px[16 * 640 + 15] === 0xff000000);
  mz.render400(px, null, 'color');
  ok('white when not green', px[0] === 0xffffffff);
  mz.cpu.m.wr(0xE003, 0x00); mz.render400(px, null, 'green');
  ok('V-GATE low: blank', px.every(v => v === 0xff000000));
  mz.cpu.m.wr(0xE003, 0x01);
}
{ // without a character ROM: the player's font for letters and digits
  const mz = new MZ80K({ monitor: rom, seed: 5 }); mz.run(1000);
  const f16 = new Uint16Array(256 * 16); for (let r = 0; r < 16; r++) f16[0x41 * 16 + r] = 0xffff;   // 'A' all dots
  mz.vram.fill(0); mz.vram[0] = 0x01;   // display code 01h = A
  const px = new Uint32Array(640 * 400); mz.render400(px, { f16 }, 'green');
  ok('no character ROM: display code 01h drawn as the font\'s A', px[0] === 0xff33ff66 && px[15 * 640 + 15] === 0xff33ff66);
  ok('screen text', mz.screenText().startsWith('A\n'));
}
// ---- the tape and the speaker, without a ROM: the CPU sits in a loop; the test plays the 8255 / 8253 itself ----
const { Tape } = require('../web/js/tape.js');
const mkMZT = (name, load, body) => {
  const h = new Uint8Array(128); h[0] = 1; (name + '\r').split('').forEach((c, i) => { h[1 + i] = c.charCodeAt(0); });
  h[0x12] = body.length & 255; h[0x13] = body.length >> 8; h[0x14] = load & 255; h[0x15] = load >> 8; h[0x16] = load & 255; h[0x17] = load >> 8;
  const m = new Uint8Array(128 + body.length); m.set(h); m.set(body, 128); return m;
};
const loop = new Uint8Array(4096).fill(0xff); loop.set([0x18, 0xFE]);   // JR $
{
  const mz = new MZ80K({ monitor: loop, seed: 2 }), w = (a, v) => mz.cpu.m.wr(a, v), r = a => mz.cpu.m.rd(a);
  w(0xE003, 0x8A); mz.run(100);
  ok('no cassette: the motor does not run', !(r(0xE002) & 0x10));
  mz.tape.load(mkMZT('T', 0x1200, [1, 2, 3])); mz.run(100);
  ok('a cassette put in turns the motor on (PLAY)', !!(r(0xE002) & 0x10) && mz.tape.playing);
  w(0xE003, 0x06); w(0xE003, 0x07); mz.run(10);
  ok('an M-ON pulse stops it', !(r(0xE002) & 0x10) && !mz.tape.playing);
  w(0xE003, 0x06); w(0xE003, 0x07); mz.run(10);
  ok('and the next starts it again', !!(r(0xE002) & 0x10) && mz.tape.playing);
  // the first pulses: 22000 short ones (480 T high, 540 T low) from the start of the tape
  mz.tape.rewind(); mz.tape.since = mz.cpu.t;
  const t0 = mz.cpu.t, hi = [];
  for (let k = 0; k < 3 * 1020; k += 10) { mz.cpu.t = t0 + k; hi.push((r(0xE002) >> 5) & 1); }
  const highs = hi.reduce((n, v) => n + v, 0) * 10;
  ok('RDATA: the leader\'s pulses are 480 T high in 1020 T', Math.abs(highs - 3 * 480) <= 30, highs + ' T high in 3060 T');
  ok('80K timing on this deck', mz.tape.timing === Tape.TIMING_80K && mz.tape.track.total > 22000 * 1020);
}
{ // writing: the test sends a file's pulses on WDATA (C bit 1), the header and the body with the motor stopped between
  const mz = new MZ80K({ monitor: loop, seed: 2 }), w = (a, v) => mz.cpu.m.wr(a, v);
  w(0xE003, 0x8A); mz.tape.blank(); mz.run(10);
  const body = Array.from({ length: 300 }, (_, i) => (i * 13) & 255), file = mkMZT('SAVED', 0x2000, body);
  let t = mz.cpu.t + 100;
  const pulse = (b) => { mz.cpu.t = t; w(0xE003, 0x03); t += b ? 940 : 480; mz.cpu.t = t; w(0xE003, 0x02); t += b ? 1000 : 540; };
  const block = (d) => { let ones = 0; for (const v of d) { pulse(1); for (let k = 7; k >= 0; k--) { pulse((v >> k) & 1); ones += (v >> k) & 1; } }
    for (const v of [ones >> 8, ones & 255]) { pulse(1); for (let k = 7; k >= 0; k--) pulse((v >> k) & 1); } pulse(1); };
  const part = (gap, marks, d) => { for (let i = 0; i < gap; i++) pulse(0); for (let i = 0; i < marks; i++) pulse(1); for (let i = 0; i < marks; i++) pulse(0); pulse(1); block(d); for (let i = 0; i < 256; i++) pulse(0); block(d); };
  let saved = null; mz.tape.onsave = m => { saved = m; };
  part(22000, 40, file.subarray(0, 128));
  mz.cpu.t = t; w(0xE003, 0x06); w(0xE003, 0x07);   // motor off (WRINF ends)
  ok('a header alone is not a file yet', saved === null && !mz.tape.playing);
  t += 200000; mz.cpu.t = t; w(0xE003, 0x06); w(0xE003, 0x07);   // motor on (WRDAT)
  part(11000, 20, file.subarray(128));
  mz.cpu.t = t; w(0xE003, 0x06); w(0xE003, 0x07);
  ok('header + body written: the file is saved as it was', !!saved && saved.length === file.length && saved.every((v, i) => v === file[i]), saved && saved.length);
}
{ // the speaker: counter 0 (1 MHz) mode 3, count 1000, gate open -> 1 kHz
  const mz = new MZ80K({ monitor: loop, seed: 2 }), w = (a, v) => mz.cpu.m.wr(a, v), ev = [];
  mz.onspeaker = (t, v) => ev.push([t, v]);
  const t0 = mz.cpu.t; w(0xE007, 0x36); w(0xE004, 1000 & 255); w(0xE004, 1000 >> 8); mz.run(20000);
  ok('gate closed: silent (at most the control word\'s OUT0 high until the count)', ev.length <= 2 && ev.every(e => e[0] - t0 < 100), ev.length);
  ev.length = 0; w(0xE008, 1); mz.run(2e6 / 10);
  const on = ev.filter(e => e[1] === 5).length;
  ok('gate open: 1 kHz', on >= 99 && on <= 101, on + ' in 0.1 s');
  w(0xE008, 0); const n = ev.length; mz.run(20000);
  ok('gate closed again: off and silent', ev.length - n <= 1 && ev[ev.length - 1][1] === 4);
}
{ // control words alone (no count): the speaker follows OUT0 (36h high, 30h low; STAR FORT's chords)
  const mz = new MZ80K({ monitor: loop, seed: 2 }), w = (a, v) => mz.cpu.m.wr(a, v), ev = [];
  mz.onspeaker = (t, v) => ev.push([t, v]);
  const toggle = () => { for (let i = 0; i < 100; i++) { w(0xE007, 0x36); mz.run(500); w(0xE007, 0x30); mz.run(500); } };
  const count = (from, v) => ev.slice(from).filter(e => e[1] === v).length;
  toggle();
  ok('control words, gate closed (GATE0 only stops counting): 100 highs and 100 lows (2 kHz)', count(0, 5) === 100 && count(0, 4) === 100, count(0, 5) + ' / ' + count(0, 4));
  w(0xE008, 1); const m = ev.length; toggle();
  ok('control words, gate open: the same', count(m, 5) === 100 && count(m, 4) === 100, count(m, 5) + ' / ' + count(m, 4));
  w(0xE007, 0x36); w(0xE004, 1000 & 255); w(0xE004, 1000 >> 8); const n = ev.length; mz.run(2e6 / 10);
  const sq = ev.slice(n).filter(e => e[1] === 5).length;
  ok('and a count afterwards plays the square wave as before (1 kHz)', sq >= 99 && sq <= 101, sq);
  w(0xE008, 0); mz.run(1000);
  ok('gate closed: off', ev[ev.length - 1][1] === 4);
}
{ // a cassette put in before power on: started at 0.8 s although the tape has been playing since power on (2026-12-10 fix)
  const mz = new MZ80K({ monitor: loop, seed: 2 });
  mz.tape.load(mkMZT('BOOT', 0x1200, [0x3E, 0x42, 0x32, 0x00, 0x30, 0x18, 0xFE]));
  for (let i = 0; i < 10; i++) mz.run(2e5);   // (as the page runs it: frame by frame)
  ok('a cassette in at power on: its first file is started at 0.8 s', mz.started && mz.bootName === 'BOOT' && mz.ram[0x3000] === 0x42, mz.bootName);
}
ok('monitorKind: the test monitor is not one', MZ80K.monitorKind(rom) === null);
ok('monitorKind: a 2 KB file is not one', MZ80K.monitorKind(new Uint8Array(2048)) === null);

// ---- with the user's ROMs ----
const dir = path.join(__dirname, '..', 'rom80k');
const files = fs.existsSync(dir) ? fs.readdirSync(dir).map(f => path.join(dir, f)).filter(f => fs.statSync(f).isFile()) : [];
const mons = files.filter(f => fs.statSync(f).size === 4096).filter(f => MZ80K.monitorKind(fs.readFileSync(f)) === '80k');
const cgf = files.find(f => fs.statSync(f).size === 2048);
if (!mons.length) console.log('skip: no MZ-80K monitor ROM in rom80k/');
const KM = {}; ['13579-', '24680', 'QETUO=', 'WRYIP', 'ADGJL', 'SFHK;', 'ZCBM.', 'XVN,/'].forEach((s, r) => s.split('').forEach((c, b) => { KM[c] = [r, 1 << b]; }));
KM['\r'] = [8, 16]; KM[' '] = [9, 2];
for (const f of mons) {
  const name = path.basename(f);
  const mz = new MZ80K({ monitor: fs.readFileSync(f), cg: cgf ? fs.readFileSync(cgf) : null });
  const sec = s => mz.run(2e6 * s);
  sec(1);
  const scr = mz.screenText();
  ok(name + ': starts (a prompt on the screen)', /\S/.test(scr) && mz.cpu.pc < 0x1000, JSON.stringify(scr.split('\n').filter(l => l.trim())[0]));
  if (/MONITOR SP-1002/.test(scr)) {
    for (const ch of 'LOAD\r') { const k = KM[ch]; mz.key(k[0], k[1], 1); sec(0.06); mz.key(k[0], k[1], 0); sec(0.06); }
    sec(0.5);
    ok(name + ': LOAD with no tape asks for PLAY', /PLAY/.test(mz.screenText()));
  }
  {
    // LOAD a file of the test's own: it shows OK on row 10 and stops in a loop at 1208h
    const t2 = new MZ80K({ monitor: fs.readFileSync(f), cg: cgf ? fs.readFileSync(cgf) : null }); t2.run(2e6);
    for (const ch of (/SP-1002/.test(scr) ? 'LOAD\r' : 'L\r')) { const k = KM[ch]; t2.key(k[0], k[1], 1); t2.run(1.2e5); t2.key(k[0], k[1], 0); t2.run(1.2e5); }
    t2.tape.load(mkMZT('TESTPROG', 0x1200, [0x21, 0x90, 0xD1, 0x36, 0x0F, 0x23, 0x36, 0x0B, 0x18, 0xFE]));
    for (let i = 0; i < 60 && t2.cpu.pc !== 0x1208; i++) t2.run(1e6);
    ok(name + ': LOAD reads an MZT from the tape and runs it', t2.cpu.pc === 0x1208 && t2.vram[400] === 0x0F && t2.vram[401] === 0x0B, (t2.cpu.t / 2e6).toFixed(1) + ' s');
    // WRINF (0021h) + WRDAT (0024h) onto a blank tape: the same file comes back
    const t3 = new MZ80K({ monitor: fs.readFileSync(f) }); t3.run(2e6);
    const file = mkMZT('SAVED', 0x2000, Array.from({ length: 256 }, (_, i) => (i * 7) & 255));
    t3.ram.set(file.subarray(0, 128), 0x10F0); t3.ram.set(file.subarray(128), 0x2000);
    [0xCD, 0x21, 0, 0xCD, 0x24, 0, 0x18, 0xFE].forEach((v, i) => { t3.ram[0x1300 + i] = v; });
    t3.tape.blank(); t3.cpu.pc = 0x1300; t3.cpu.sp = 0x10F0;
    let saved = null; t3.tape.onsave = m => { saved = m; };
    for (let i = 0; i < 80 && t3.cpu.pc !== 0x1306; i++) t3.run(1e6);
    ok(name + ': SAVE (WRINF + WRDAT) writes the same file', !!saved && saved.length === file.length && saved.every((v, i) => i >= 0x18 && i < 128 || v === file[i]));
    // the bell (003Eh): about 880 Hz (1 MHz / 1137)
    const t4 = new MZ80K({ monitor: fs.readFileSync(f) }); t4.run(2e6); const ev = []; t4.onspeaker = (t, v) => ev.push([t, v]);
    [0xCD, 0x3E, 0, 0x18, 0xFE].forEach((v, i) => { t4.ram[0x1300 + i] = v; }); t4.cpu.pc = 0x1300; t4.cpu.sp = 0x10F0; t4.run(2e6);
    const hz = ev.length > 2 ? ev.filter(e => e[1] === 5).length / ((ev[ev.length - 1][0] - ev[0][0]) / 2e6) : 0;
    ok(name + ': the bell sounds at about 880 Hz', Math.abs(hz - 880) < 15, hz.toFixed(0) + ' Hz');
  }
  // the clock: TIMST (0033h) A = 0 (AM), DE = 43198 s; 4 s later TIMRD (003Bh) says PM (A = 1): counter 2 and the interrupt
  const m = new MZ80K({ monitor: fs.readFileSync(f) }); m.run(2e6);
  [0x3E, 0, 0x11, 0xBE, 0xA8, 0xCD, 0x33, 0, 0x18, 0xFE].forEach((b, i) => { m.ram[0x1200 + i] = b; });
  m.cpu.pc = 0x1200; m.cpu.sp = 0x10F0; m.run(2e6 * 5);
  [0xCD, 0x3B, 0, 0x18, 0xFE].forEach((b, i) => { m.ram[0x1210 + i] = b; }); m.cpu.pc = 0x1210; m.run(2e5);
  ok(name + ': the clock turns AM into PM by the interrupt', m.cpu.a === 1 && m.cpu.e + 256 * m.cpu.d < 10, 'A ' + m.cpu.a + ', ' + (m.cpu.e + 256 * m.cpu.d) + ' s');
}
console.log(bad ? 'FAILED: ' + bad : 'mz80k: all OK');
process.exit(bad ? 1 : 0);
