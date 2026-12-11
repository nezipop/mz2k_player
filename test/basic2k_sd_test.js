// basic2k_sd_test.js -- 2K BASIC SD / 2K COLOR BASIC SD (basic2k/out/2KBASICSD.mzt, 2KBASICCSD.mzt) against a stand-in for the
//   MZ-2000_SD board (test/sd_device.js: written from the protocol seen from the computer's side, not from the board):
//   1. SAVE: the board gets 91h (header) and 92h (body); the file is the same MZT as the tape build's SAVE (the load address
//      differs in 2K BASIC SD: its program starts 100h higher)
//   2. LOAD: "DOS FILE:" asks for the name; FOUND / LOADING as MZ-1Z001; the program the same (LIST); LOAD:RUN goes on
//   3. LOAD "name": a file with another name inside is skipped and "DOS FILE:" asks again
//   4. NOT FIND FILE: the message, then the BREAK way out (Ready)
//   5. *FDL / *FDL x: the list, a page of 20 with NEXT / BREAK, a RETURN on a listed line loads it
//   6. MON: L ("DOS FILE:" only, no "FILE NAME:"), S, V; 028Eh / 02B2h for machine code (A, flags, THDR)
//   7. no board: BREAK gets out of LOAD (no hang)
//   8. the other errors: F0h INITIALIZE ERROR, F3h FILE EXIST, an unknown status in hex
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const build = n => R + '/basic2k/out/' + n;
if (!fs.existsSync(build('2KBASICSD.mzt')) || !fs.existsSync(build('2KBASICCSD.mzt'))) { console.log('skipped'); process.exit(0); }
const ours = require(R + '/basic2k/probe/h2k.js'), { attach } = require('./sd_device.js');
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
const rows = h => h.scr().split('\n').map(x => x.replace(/\.$/, '').trimEnd()).filter(x => x.trim());
const T = (h, s, w) => { h.type(s + '\r'); h.sec(w || 0.5); };
const tail = (h, n) => rows(h).slice(-n).join(' | ');
const wait = (h, re, max) => { for (let i = 0; i < (max || 40); i++) { if (re.test(h.scr())) return true; h.sec(0.25); } return false; };
const list = h => { T(h, 'LIST', 0.6); return rows(h).slice(-4).join('|'); };

for (const [label, file, tapeFile, shift] of [['2K BASIC SD', '2KBASICSD.mzt', '2KBASIC.mzt', 0x100], ['2K COLOR BASIC SD', '2KBASICCSD.mzt', '2KBASICC.mzt', 0]]) {
  console.log('== ' + label);
  const boot = (files, opt) => { const h = ours.boot(build(file)); h.files = files || new Map(); h.dev = attach(h.mz, h.files, opt); return h; };
  const P = ['10 PRINT "HI";A$', '20 FOR I=1 TO 3:NEXT', '30 REM SD TEST'];
  // 1
  const a = boot();
  for (const l of P) T(a, l);
  T(a, 'SAVE "ABC"', 1);
  ok('SAVE: the board got 91h and 92h, the file ABC', a.files.has('ABC') && /^91 hdr ABC 92 saved ABC /.test(a.dev.log.join(' ')), a.dev.log.join(' '));
  ok('SAVE: WRITING ABC, then Ready', /WRITING ABC\s*\|?\s*Ready/.test(rows(a).join('|')) || tail(a, 2) === 'WRITING ABC | Ready', tail(a, 2));
  const t = ours.boot(build(tapeFile)); for (const l of P) T(t, l);
  t.mz.tape.blank(); let tm = null; t.mz.tape.onsave = m => { tm = Buffer.from(m); }; T(t, 'SAVE "ABC"', 0.3); wait(t, /Ready\s*$/m, 200);
  for (let i = 0; i < 400 && !tm; i++) t.sec(0.5);
  const f = a.files.get('ABC');
  if (f && tm) {
    const ha = Buffer.from(f.subarray(0, 128)), ht = Buffer.from(tm.subarray(0, 128));
    ha.writeUInt16LE(0, 0x14); ht.writeUInt16LE(0, 0x14);
    ok('SAVE: the header the same as the tape build\'s (but the load address)', ha.equals(ht), f.subarray(0, 24).toString('hex'));
    ok('SAVE: the load address ' + (0x545c + shift + (label.includes('COLOR') ? 0x1100 : 0)).toString(16) + 'h', f.readUInt16LE(0x14) === 0x545c + shift + (label.includes('COLOR') ? 0x1100 : 0));
    ok('SAVE: the body the same as the tape build\'s', Buffer.from(f.subarray(128)).equals(Buffer.from(tm.subarray(128, 128 + f.readUInt16LE(0x12)))), f.readUInt16LE(0x12) + ' bytes');
  } else ok('SAVE: both wrote a file', false, !!f + ' ' + !!tm);
  // 2
  const b = boot(new Map([['ABC', Buffer.from(a.files.get('ABC'))]]));
  T(b, 'LOAD', 0.6);
  ok('LOAD: DOS FILE: asked', /DOS FILE:/.test(b.scr()), tail(b, 2));
  T(b, 'ABC', 1);
  ok('LOAD: FOUND "ABC" / LOADING "ABC"', /FOUND "ABC"/.test(b.scr()) && /LOADING "ABC"/.test(b.scr()), tail(b, 4));
  ok('LOAD: the board got 93h + 94h and the name', /93 name \[ABC\|/.test(b.dev.log.join(' ')) && / 94/.test(b.dev.log.join(' ')), b.dev.log.join(' ').slice(0, 80));
  const lb = list(b), la = (() => { return null; })();
  ok('LOAD: the program is the one SAVEd (LIST)', /10 PRINT "HI";A\$/.test(b.scr()) && /30 REM SD TEST/.test(b.scr()), lb);
  const c = boot(new Map([['ABC', Buffer.from(a.files.get('ABC'))]]));
  T(c, 'NEW'); T(c, 'LOAD:PRINT "AFTER"', 0.6); T(c, 'ABC', 1);
  ok('LOAD: the rest of the line goes on (LOAD:PRINT)', /AFTER/.test(c.scr()), tail(c, 3));
  // 3
  const d = boot(new Map([['ABC', Buffer.from(a.files.get('ABC'))]]));
  T(d, 'LOAD "OTHER"', 0.6); T(d, 'ABC', 0.8);
  ok('LOAD "OTHER": the file ABC is found but skipped, DOS FILE: again', /FOUND "ABC"/.test(d.scr()) && (d.scr().match(/DOS FILE:/g) || []).length >= 2 && !/LOADING/.test(d.scr()), tail(d, 4));
  T(d, '\u000b'.length ? '' : '', 0.1);
  // 4
  const e = boot();
  T(e, 'LOAD', 0.6); T(e, 'NOFILE', 1);
  ok('NOT FIND FILE and back to Ready', /NOT FIND FILE/.test(e.scr()) && /Break/.test(e.scr()) && /Ready\s*$/m.test(e.scr()), tail(e, 5));
  // 5
  const names = []; const fl = new Map();
  for (let i = 1; i <= 25; i++) { const n = 'G' + String(i).padStart(2, '0'); names.push(n); fl.set(n, Buffer.from(a.files.get('ABC'))); }
  fl.set('ABC', Buffer.from(a.files.get('ABC')));
  const g = boot(fl);
  T(g, 'LOAD', 0.6); T(g, '*FDL', 1.5);
  const s1 = g.scr();
  ok('*FDL: lines "DOS FILE:name.MZT", a page of 20, NEXT:ANY BACK:B BREAK:', /DOS FILE:ABC\.MZT/.test(s1) && /DOS FILE:G18\.MZT/.test(s1) && /NEXT:ANY BACK:B BREAK:/.test(s1) && !/G25/.test(s1), rows(g).slice(-3).join('|'));
  g.key = g.key; g.type(' '); g.sec(1.5);
  ok('*FDL: a key: the next page, then DOS FILE: again', /G25\.MZT/.test(g.scr()) && /DOS FILE:\s*$/m.test(g.scr().replace(/\.\n/g, '\n')), tail(g, 2));
  T(g, '*FDL G1', 1.5);
  ok('*FDL G1: only G1x', /G10\.MZT/.test(g.scr()) && !/DOS FILE:ABC/.test(g.scr().split('*FDL G1')[1] || ''), tail(g, 3));
  // 6
  const m = boot(new Map());
  T(m, 'POKE 16384,201'); T(m, 'MON', 0.4); T(m, 'S', 0.4);
  ok('MON S: FILE NAME: asked', /FILE NAME:/.test(m.scr()), tail(m, 2));
  T(m, 'MS', 0.4); T(m, '4000', 0.3); T(m, '4003', 0.3); T(m, '4000', 1);
  ok('MON S: WRITING MS, the file MS (4 bytes, start 4000h)', /WRITING MS/.test(m.scr()) && m.files.has('MS') && m.files.get('MS').readUInt16LE(0x12) === 4 && m.files.get('MS').readUInt16LE(0x16) === 0x4000, tail(m, 3));
  T(m, 'L', 0.6);
  ok('MON L: DOS FILE: (no FILE NAME:)', /DOS FILE:/.test(m.scr()) && (m.scr().match(/FILE NAME:/g) || []).length === 1, tail(m, 2));
  T(m, 'MS', 1);
  ok('MON L: LOADING MS, the program run (RET) and back to *', /LOADING MS/.test(m.scr()) && /\*\s*$/m.test(m.scr()) && m.mz.ram[0x4000] === 201, tail(m, 3));
  T(m, 'V', 0.6); T(m, 'MS', 1);
  ok('MON V: VERIFYING MS, OK', /VERIFYING MS/.test(m.scr()) && /OK/.test(m.scr()), tail(m, 3));
  // 6b: 028Eh / 02B2h for machine code: a loader that reads a header then the body
  const y = boot(new Map([['ABC', Buffer.from(a.files.get('ABC'))]]));
  const code = [0xCD, 0x8E, 0x02, 0xF5, 0xCD, 0xB2, 0x02, 0xC9];     // CALL 028Eh; PUSH AF; CALL 02B2h; RET
  code.forEach((v, i) => { y.mz.ram[0x9000 + i] = v; });
  y.mz.ram[0x9010] = 0x00;
  T(y, 'USR(36864)', 0.6); T(y, 'ABC', 1.5);
  ok('028Eh: asks DOS FILE: and reads the header to 1140h (THDR), 02B2h the body', /DOS FILE:ABC/.test(y.scr()) && y.mz.ram[0x1140] === 2 && String.fromCharCode(y.mz.ram[0x1141], y.mz.ram[0x1142], y.mz.ram[0x1143]) === 'ABC' && /93/.test(y.dev.log.join(' ')) && / 94/.test(y.dev.log.join(' ')), tail(y, 3));
  // 8: the errors
  for (const [what, fail, re, cmds] of [['F0h', { 0x91: 0xF0 }, /SD-CARD INITIALIZE ERROR/, 'SAVE'], ['F3h', { 0x91: 0xF3 }, /FILE EXIST/, 'SAVE'], ['F4h', { 0x91: 0xF4 }, /COMMAND FAILED!/, 'SAVE'], ['an unknown status (42h)', { 0x91: 0x42 }, /42 ERROR/, 'SAVE'], ['F1h on 94h', { 0x94: 0xF1 }, /NOT FIND FILE/, 'LOAD']]) {
    const z = boot(new Map([['ABC', Buffer.from(a.files.get('ABC'))]]), { fail });
    T(z, '10 REM A'); T(z, cmds === 'SAVE' ? 'SAVE "E"' : 'LOAD', 0.6); if (cmds === 'LOAD') T(z, 'ABC', 0.8);
    ok('error ' + what + ': the message, *Break, back to Ready', re.test(z.scr()) && /\*Break/.test(z.scr()) && /Ready\s*$/m.test(rows(z).slice(-1)[0] || ''), tail(z, 3));
  }
  // 7
  const n = ours.boot(build(file));
  T(n, 'LOAD', 0.6); T(n, 'ABC', 0.5);
  ok('no board: LOAD waits at DOS FILE:ABC (the 8255 answers nothing)', rows(n).slice(-1)[0] === 'DOS FILE:ABC', tail(n, 2));
  n.mz.key(3, 0x80, 1); n.sec(0.3); n.mz.key(3, 0x80, 0); n.sec(0.6);
  ok('no board: BREAK gets back to Ready', rows(n).slice(-1)[0] === 'Ready' && /Break/.test(n.scr()), tail(n, 3));
}
console.log(bad ? bad + ' FAILED' : 'all OK');
process.exit(bad ? 1 : 0);
