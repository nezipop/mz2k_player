// sheath_disk_test.js -- SHEATH's disks (2026-12-01) against the real MZ-2000 S-OS (testsw/MZ-2000_S-OS_SWORD_J1300.d88,
//   booted in the player and used as the reference): the same Z80 probes call #FILE #ROPEN #RDD #DRDSB #FCB #WOPEN #WRD
//   #KILL #SET #RESET #NAME under both, and what they leave (flags CY / Z, A on errors, the file block, the work area,
//   memory, and every byte of the disks) must be the same; the monitor's DIR / S / K / N / L too (the screen); a plain
//   .2D image; a game from the disk (MIS COMMANDER); the S-OS disk check.   node test/sheath_disk_test.js
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const { MZ } = require('../web/js/mz.js'); require('../web/js/keymap.js'); const KEYS = globalThis.MZKEYS;
const SOS = R + '/testsw/MZ-2000_S-OS_SWORD_J1300.d88';
if (!fs.existsSync(SOS)) { console.log('no ' + path.relative(R, SOS) + ': skipped'); process.exit(0); }
let bad = 0; const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!c) bad++; };
const hex = (m, a, n) => Array.from(m.slice(a, a + n), x => x.toString(16).padStart(2, '0')).join(' ');
// ---- disks ----
function blankD88(storedByte) {
  const tracks = 80, ss = 256, tlen = 16 * (16 + ss), size = 0x2B0 + tracks * tlen, d = new Uint8Array(size), dv = new DataView(d.buffer);
  dv.setUint32(0x1C, size, true);
  for (let t = 0; t < tracks; t++) {
    const o = 0x2B0 + t * tlen; dv.setUint32(0x20 + 4 * t, o, true);
    for (let s = 0; s < 16; s++) { const p = o + s * (16 + ss); d[p] = t >> 1; d[p + 1] = t & 1; d[p + 2] = s + 1; d[p + 3] = 1; d[p + 4] = 16; d[p + 15] = 1; d.fill(storedByte, p + 16, p + 16 + ss); }
  }
  return d;
}
function sosBlank() {   // FAT: clusters 0, 1 used, 80 on 8Fh; directory FFh (records as S-OS counts them, bytes as they are)
  const d = blankD88(0), dv = new DataView(d.buffer), rec = n => dv.getUint32(0x20 + 4 * (n >> 4), true) + (n & 15) * 272 + 16;
  d[rec(14)] = 1; d[rec(14) + 1] = 0x8F; d.fill(0x8F, rec(14) + 80, rec(14) + 256);
  for (let n = 16; n < 32; n++) d.fill(0xFF, rec(n), rec(n) + 256);
  return d;
}
const diskBytes = dk => { const a = []; for (const t of dk.tracks) for (const s of t) a.push(...s.data); return a; };
// ---- the machines: the real S-OS (booted from its disk: monitor *, J, 1300) and SHEATH (device A) ----
function harness(mz) {
  const sec = s => mz.run(4e6 * s);
  const screen = () => { const w = mz.e8 & 0x20 ? 80 : 40; let t = ''; for (let r = 0; r < 25; r++) { let l = ''; for (let c = 0; c < w; c++) { const ch = mz.txt[r * w + c]; l += ch >= 32 && ch < 127 ? String.fromCharCode(ch) : ch ? '.' : ' '; } t += l.trimEnd() + '\n'; } return t.replace(/\n+$/, ''); };
  const key = ch => {
    const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(ch.toUpperCase());
    const k = ch === ' ' ? [3, 1, false] : ch === '\r' ? [3, 2, false] : L >= 0 ? [4 + ((L + 1) >> 3), (L + 1) & 7, ch !== ch.toUpperCase()] : KEYS.CHAR[ch];
    if (k[2]) { mz.key(11, 4, 1); sec(0.03); }
    mz.key(k[0], 1 << k[1], 1); sec(0.06); mz.key(k[0], 1 << k[1], 0); sec(0.03); if (k[2]) mz.key(11, 4, 0); sec(0.04);
  };
  const type = s => { for (const ch of s) key(ch); };
  const waitFor = (re, s) => { for (let i = 0; i < s * 10; i++) { if (re.test(screen())) return true; sec(0.1); } return false; };
  return { mz, sec, screen, type, waitFor };
}
function real(disk2) {
  const mz = new MZ({ seed: 3 }); mz.fdc.insert(0, fs.readFileSync(SOS), 'sos'); if (disk2) mz.fdc.insert(1, disk2, 'b');
  const h = harness(mz);
  if (!h.waitFor(/\*\s*$/m, 15)) throw new Error('real S-OS: no monitor');
  h.type('J\r'); h.waitFor(/J-ADR/, 3); h.type('1300\r');
  if (!h.waitFor(/S-OS\s+SWORD/, 5)) throw new Error('real S-OS: did not start');
  h.sec(0.5); return h;
}
function sheath(disk2, disk1) {
  const mz = new MZ({ seed: 3 }); mz.fdc.insert(0, disk1 || fs.readFileSync(SOS), 'a'); if (disk2) mz.fdc.insert(1, disk2, 'b');
  mz.sosStart(); mz.run(4e6 * 0.5); mz.ram[0x1F5D] = 0x41;
  return harness(mz);
}
// ---- a tiny assembler for the probes (at A000h, results at B000h, data patterned at 8000h-9FFFh) ----
function asm(lines) {
  const out = [], lab = {}, fix = [], w = v => out.push(v & 255, (v >> 8) & 255), ref = v => { if (typeof v === 'string') { fix.push([out.length, v]); w(0); } else w(v); };
  for (const l of lines) {
    if (typeof l === 'string') { lab[l.slice(0, -1)] = out.length; continue; }
    const [op, a, b, n] = l;
    if (op === 'ld_a') out.push(0x3E, a); else if (op === 'ld_hl') { out.push(0x21); ref(a); } else if (op === 'ld_de') { out.push(0x11); ref(a); }
    else if (op === 'call') { out.push(0xCD); ref(a); } else if (op === 'jp') { out.push(0xC3); ref(a); }
    else if (op === 'st_af') { out.push(0xF5, 0xE1, 0x22); ref(a); } else if (op === 'st_hl') { out.push(0x22); ref(a); } else if (op === 'st_a') { out.push(0x32); ref(a); }
    else if (op === 'copy') { out.push(0x21); w(a); out.push(0x11); w(b); out.push(0x01); w(n); out.push(0xED, 0xB0); }
    else if (op === 'str') out.push(...Array.from(a, c => c.charCodeAt(0)), 13);
  }
  return { out, lab, fix };
}
function run(h, prog, real, secs) {
  const m = h.mz.ram; for (let i = 0x8000; i < 0xA000; i++) m[i] = (i * 7 + (i >> 8)) & 255;
  const b = prog.out.slice(); for (const [o, nm] of prog.fix) { const v = 0xA000 + prog.lab[nm]; b[o] = v & 255; b[o + 1] = v >> 8; }
  m.set(b, 0xA000); m.fill(0xEE, 0xB000, 0xB100);
  if (real) h.type('J A000\r');
  else { const c = h.mz.cpu; c.sp = 0x1140; c.push(0x1FFA); c.pc = 0xA000; h.mz.sos.wait = 0; }
  h.sec(secs || 8);
}
// AF words at B000h.. -> "CY Z A(if CY)" so flags that do not matter are not compared
const flags = (m, n) => { const o = []; for (let i = 0; i < n; i++) { const f = m[0xB000 + i * 2], a = m[0xB001 + i * 2]; o.push((f & 1 ? 'C' : '-') + (f & 0x40 ? 'Z' : '-') + (f & 1 ? a.toString(16) : '')); } return o.join(' '); };
const set = (dt, size, ex) => [['ld_hl', dt], ['st_hl', 0x1F70], ['ld_hl', size], ['st_hl', 0x1F72], ['ld_hl', ex], ['st_hl', 0x1F6E]];
const file = (n, a) => [['ld_a', a || 1], ['ld_de', n], ['call', 0x1FA3]];
// 1. reading
{
  const P = asm([...file('z'), ['call', 0x2009], ['st_af', 0xB000], ['copy', 0x1140, 0xB040, 32], ['copy', 0x1F6E, 0xB060, 6], ['call', 0x1FA6], ['st_af', 0xB002],
    ...file('n'), ['call', 0x2009], ['st_af', 0xB004], ...file('z', 4), ['call', 0x2009], ['st_af', 0xB006],
    ['ld_hl', 0x8000], ['ld_de', 16], ['ld_a', 2], ['call', 0x2000], ['st_af', 0xB008], ['ld_hl', 0x8200], ['ld_de', 0x500], ['ld_a', 1], ['call', 0x2000], ['st_af', 0xB00A],
    ['call', 0x1FA9], ['st_af', 0xB00C], ['copy', 0x1140, 0xB070, 32], ['call', 0x1FA9], ['call', 0x1FA9], ['st_af', 0xB00E], ['copy', 0x1140, 0xB090, 32],
    ...file('m'), ['copy', 0x1140, 0xB0B0, 18], ...file('b'), ['copy', 0x1F5D, 0xB0D0, 1], ['ld_a', 0x41], ['st_a', 0x1F5D],
    ['jp', 0x1FFA], 'z:', ['str', 'ZEDA'], 'n:', ['str', 'NOFILE'], 'm:', ['str', 'MAGIC SAMPLE.1'], 'b:', ['str', 'B:FOO.BAR']]);
  const r = real(), s = sheath(); run(r, P, true); run(s, P, false);
  const a = r.mz.ram, b = s.mz.ram;
  ok('reading: CY / Z / error of #ROPEN #RDD #DRDSB #FCB', flags(a, 8) === flags(b, 8), flags(a, 8) + ' / ' + flags(b, 8));
  ok('reading: the file block and work area after #ROPEN', hex(a, 0xB040, 32) === hex(b, 0xB040, 32) && hex(a, 0xB060, 6) === hex(b, 0xB060, 6), hex(b, 0xB040, 32));
  ok('reading: ZEDA loaded the same (3000h-4CFFh)', hex(a, 0x3000, 0x1D00) === hex(b, 0x3000, 0x1D00));
  ok('reading: #DRDSB records 16, 17', hex(a, 0x8000, 512) === hex(b, 0x8000, 512));
  ok('reading: #FCB walks the directory from its first entry', hex(a, 0xB070, 64) === hex(b, 0xB070, 64));
  ok('reading: #FILE "MAGIC SAMPLE.1" (name 13 + extension 3) and "B:" sets the device', hex(a, 0xB0B0, 18) === hex(b, 0xB0B0, 18) && a[0xB0D0] === b[0xB0D0] && b[0xB0D0] === 0x42, hex(b, 0xB0B0, 18));
}
// 2. writing (a blank S-OS disk in drive 2)
{
  const P = asm([...file('a'), ...set(0x8000, 0x0345, 0x8010), ['call', 0x1FAF], ['st_af', 0xB000], ['call', 0x1FAC], ['st_af', 0xB002],
    ...file('s'), ...set(0x9000, 0x1234, 0x9000), ['call', 0x1FAF], ['call', 0x1FAC], ['st_af', 0xB004],
    ...file('t', 4), ...set(0x8000, 0x0010, 0x0000), ['call', 0x1FAF], ['call', 0x1FAC], ['st_af', 0xB006],
    ...file('a'), ...set(0x8200, 0x0500, 0x8200), ['call', 0x1FAF], ['call', 0x1FAC], ['st_af', 0xB008],   // the same name again
    ...file('s'), ['call', 0x2015], ['st_af', 0xB00A], ...file('x'), ['call', 0x2015], ['st_af', 0xB00C],
    ...file('a'), ['call', 0x200C], ['st_af', 0xB00E], ...file('a'), ['call', 0x2015], ['st_af', 0xB010],
    ...file('a'), ...set(0x8000, 0x0100, 0x8000), ['call', 0x1FAF], ['st_af', 0xB012], ['call', 0x1FAC], ['st_af', 0xB014],
    ...file('a'), ['call', 0x200F], ['st_af', 0xB016], ...file('a'), ['ld_de', 'c'], ['call', 0x2012], ['st_af', 0xB018],
    ...file('d'), ...set(0x8300, 0x0200, 0x8300), ['call', 0x1FAF], ['call', 0x1FAC], ['st_af', 0xB01A],
    ['ld_a', 0x41], ['st_a', 0x1F5D], ['jp', 0x1FFA],
    'a:', ['str', 'B:TEST.BIN'], 's:', ['str', 'B:SECOND'], 't:', ['str', 'B:TEXT.TXT'], 'x:', ['str', 'B:XXX'], 'c:', ['str', 'CCC'], 'd:', ['str', 'B:DDD']]);
  const r = real(sosBlank()), s = sheath(sosBlank()); run(r, P, true, 14); run(s, P, false, 14);
  ok('writing: CY / Z / error of #WOPEN #WRD #KILL #SET #RESET #NAME', flags(r.mz.ram, 14) === flags(s.mz.ram, 14), flags(r.mz.ram, 14) + ' / ' + flags(s.mz.ram, 14));
  ok('writing: every byte of disk B the same', diskBytes(r.mz.fdc.disks[1]).join() === diskBytes(s.mz.fdc.disks[1]).join());
}
// 3. the monitor
{
  const cmds = ['DV B', 'S TEST2:8000:81FF:8010', 'S TEST3:9000:90FF', 'DIR', 'K TEST3', 'DIR', 'N TEST2:NEW', 'K NOPE', 'DIR', 'L NEW', 'S BIG:8000:9000', 'DIR', 'DV A'];
  const out = [];
  for (const h of [real(sosBlank()), sheath(sosBlank())]) { h.type('\r'); h.sec(0.3); h.mz.ram.fill(0x5A, 0x8000, 0x9100); for (const c of cmds) { h.type(c + '\r'); h.sec(3); } out.push({ s: h.screen().split('\n').map(l => l.replace(/[._]$/, '')).join('\n'), d: diskBytes(h.mz.fdc.disks[1]).join() }); }
  ok('monitor: DIR ($.. Clusters Free) / S name:start:end:exec / K / N / L, the screen', out[0].s === out[1].s, out[1].s.split('\n').slice(-6).join(' | '));
  ok('monitor: disk B the same', out[0].d === out[1].d);
  const lines = [];
  for (const h of [real(), sheath()]) { h.type('\r'); h.sec(0.3); h.type('DIR\r'); h.sec(3); lines.push(h.screen().split('\n').slice(-25, -1).join('\n')); }
  ok('monitor: DIR of the S-OS disk (24 files)', lines[0] === lines[1]);
}
// 4. a game from the disk: MIS COMMANDER's title
{
  const scr = [];
  for (const h of [real(), sheath()]) { h.type('\r'); h.sec(0.3); h.type('L MIS COMMANDER\r'); h.sec(4); h.type('J B000\r'); h.sec(4); scr.push(h.screen().split('\n').slice(-23).map(l => l.replace(/[._]$/, '')).join('\n')); }
  ok('MIS COMMANDER from the disk: the title screen the same', scr[0] === scr[1] && /boya/.test(scr[1]));
}
// 5. a plain .2D image of the same disk, and the S-OS disk check
{
  const m = new MZ({ seed: 1 }); m.fdc.insert(0, fs.readFileSync(SOS), 'a');
  const raw = new Uint8Array(327680), dk = m.fdc.disks[0];
  for (let t = 0; t < 80; t++) for (let r = 0; r < 16; r++) { const x = dk.sectors(t >> 1, t & 1).find(q => q.r === r + 1); if (x) raw.set(x.data.subarray(0, 256), (t * 16 + r) * 256); }
  const s = sheath(null, raw); s.type('\r'); s.sec(0.3); s.type('L ZEDA\r'); s.sec(4);
  ok('.2D image: read as an S-OS disk (L ZEDA)', s.mz.sosDiskFiles(0) === 24 && s.mz.ram[0x3000] === 0xC3 && /Loading ZEDA/.test(s.screen()));
  const demo = new MZ({ seed: 1 }); demo.fdc.insert(0, fs.readFileSync(R + '/test/disks/LIEBEL.d88'), 'l');
  ok('S-OS disk check: the S-OS disk 24 files, an MZ game disk 0', m.sosDiskFiles(0) === 24 && demo.sosDiskFiles(0) === 0);
}
// 6. an X1 S-OS disk (testsw/x1sword/X1Sword.d88: the Oh!MZ 1989-02 X1 SWORD, made under X1 Hu-BASIC; the author, 2026-12-01)
//   in drive B: DIR, L sword.bin (C500h, as the file sword.bin), S it back, DIR: the screen and disk B the same
{
  const X1 = R + '/testsw/x1sword/X1Sword.d88', BIN = R + '/testsw/x1sword/sword.bin';
  if (fs.existsSync(X1) && fs.existsSync(BIN)) {
    const bin = fs.readFileSync(BIN), end = (0xC500 + bin.length - 1).toString(16).toUpperCase();
    const cmds = ['DV B', 'DIR', 'L sword.bin', 'S COPY:C500:' + end, 'DIR', 'L COPY', 'DV A'];
    const out = [];
    for (const h of [real(fs.readFileSync(X1)), sheath(fs.readFileSync(X1))]) {
      h.type('\r'); h.sec(0.3); h.mz.ram.fill(0, 0xC500, 0xE000);
      for (const c of cmds.slice(0, 3)) { h.type(c + '\r'); h.sec(3); }
      const loaded = Buffer.from(h.mz.ram.slice(0xC500, 0xC500 + bin.length)).equals(bin);
      for (const c of cmds.slice(3, 5)) { h.type(c + '\r'); h.sec(3); }
      h.mz.ram.fill(0, 0xC500, 0xE000);   // after S: L COPY must bring it back
      for (const c of cmds.slice(5)) { h.type(c + '\r'); h.sec(3); }
      const again = Buffer.from(h.mz.ram.slice(0xC500, 0xC500 + bin.length)).equals(bin);
      const sc = h.screen().split('\n').map(l => l.replace(/[._]$/, '')); out.push({ s: sc.slice(sc.indexOf('#DV B')).join('\n'), d: diskBytes(h.mz.fdc.disks[1]).join(), loaded, again, n: h.mz.sosDiskFiles(1) });
    }
    ok('X1 S-OS disk: an S-OS disk (2 files)', new MZ({ seed: 1 }).fdc && out[1].n >= 2 && (() => { const m = new MZ({ seed: 1 }); m.fdc.insert(0, fs.readFileSync(X1), 'x'); return m.sosDiskFiles(0) === 2; })());
    ok('X1 S-OS disk: L sword.bin = the file sword.bin (real / SHEATH)', out[0].loaded && out[1].loaded, out[0].loaded + ' / ' + out[1].loaded);
    ok('X1 S-OS disk: S COPY then L COPY gives it back (real / SHEATH)', out[0].again && out[1].again, out[0].again + ' / ' + out[1].again);
    ok('X1 S-OS disk: DIR / L / S, the screen the same', out[0].s === out[1].s, out[0].s === out[1].s ? out[1].s.split('\n').slice(-8).join(' | ') : '\nreal:\n' + out[0].s + '\nSHEATH:\n' + out[1].s);
    ok('X1 S-OS disk: disk B the same after S', out[0].d === out[1].d);
  } else console.log('(no testsw/x1sword/: the X1 S-OS disk skipped)');
}
console.log(bad ? bad + ' FAILED' : 'SHEATH DISK OK');
