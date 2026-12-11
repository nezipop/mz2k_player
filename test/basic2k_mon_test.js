// basic2k_mon_test.js -- MON in 2K BASIC against the real BASICs (rom/BASIC.mzt, rom/BASIC_1Z002.mzt, testsw/SB5520.mzt; not
//   shipped), the same keys on both: the commands (D, M, J, unknown letters, wrong addresses, BREAK), the tape (S writes the
//   same file, L / V messages, L jumps to its start), D's speed, RST 38h (registers, then MON).  S's header after 18h is the real monitor's left-over work
//   bytes, not compared.  The deck's waits around S's writing (0.6 / 8.3 / 8.3 s; SB-5520 1.2 / 8.6 / 8.0 s) as the real ones'
//   node test/basic2k_mon_test.js [plain|color|b80]
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..'), P = R + '/basic2k/probe/';
require(R + '/web/js/keymap.js'); const KN = globalThis.MZKEYS.NAMES;
const rb = n => { for (let r = 0; r < KN.length; r++) { const b = KN[r].indexOf(n); if (b >= 0) return [r, b]; } };
const builds = process.argv[2] ? [process.argv[2]] : ['plain', 'color', 'b80'];
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log((c ? 'OK   ' : 'FAIL ') + m); };
const T = (h, s, t) => { h.type(s); h.sec(t || 0.6); };
const lines = h => h.scr().split('\n').map(x => x.trimEnd().replace(/\.$/, '')).filter(x => x);
const tail = (h, n) => lines(h).slice(-n).join(' | ');
const brk = h => { h.mz.key(3, 0x80, 1); h.sec(0.2); h.mz.key(3, 0x80, 0); h.sec(1); };
const keys = (h, ks, S) => { for (const l of ks) { if (l[0] === '{') { const m = l.slice(1, -1).split('+').map(rb); for (const [r, b] of m) { h.mz.key(r, 1 << b, 1); h.sec(0.03); }
  h.sec(0.1); for (const [r, b] of m.reverse()) { h.mz.key(r, 1 << b, 0); h.sec(0.02); } } else h.type(l); h.sec(S); } };
const cases = [['letters', ['MON\r', 'A\r', 'B\r', 'Z\r', '\r', 'DX\r']],
  ['M then D', ['MON\r', 'M\r', 'C000\r', '12\r', 'AB\r', '{BREAK}', 'D\r', 'C000\r', 'C011\r']],
  ['wrong addresses', ['MON\r', 'D\r', '13\r', 'c000\r', ' C000\r', 'G000\r', 'C0001\r', '\r', 'C003\r']],
  ['M forms', ['MON\r', 'M\r', 'C000\r', '123\r', '\r', '4 \r', 'C010\r', '7G\r', '\r', '{BREAK}', '{BREAK}']],
  ['BREAK at the prompts', ['MON\r', 'M\r', 'C000\r', '{BREAK}', 'D\r', '{BREAK}', 'J\r', '{BREAK}', '{SHIFT+BREAK}']],
  ['RST 38h: AF BC DE HL and its address, then *', ['MON\r', 'M\r', 'C000\r', '31\r', '00\r', 'D0\r', '3E\r', '12\r', '01\r', '56\r', '34\r', '11\r', '9A\r', '78\r', '21\r', 'DE\r', 'BC\r', '37\r', 'FF\r', '{BREAK}', 'J\r', 'C000\r', 'D\r', 'C00E\r', 'C00F\r']],
  ['J 1300: Ready, the program and variables kept', ['10 PRINT 1\r', 'A=5\r', 'MON\r', 'J\r', '1300\r', 'LIST\r', 'PRINT A\r']]];
for (const b of builds) {
  const real = { plain: () => require(P + 'h.js').boot(), color: () => require(P + 'h.js').boot('BASIC_1Z002.mzt'), b80: () => require(P + 'h80.js').boot('SB5520.mzt') }[b];
  const file = R + '/basic2k/out/' + { plain: '2KBASIC', color: '2KBASICC', b80: '2KBASICB' }[b] + '.mzt';
  const ours = b === 'b80' ? () => require(P + 'h80.js').boot(file) : () => require(P + 'h2k.js').boot(file);
  if (!fs.existsSync(b === 'b80' ? R + '/testsw/SB5520.mzt' : R + '/rom/' + (b === 'color' ? 'BASIC_1Z002.mzt' : 'BASIC.mzt'))) { console.log(b + ': skipped (no real BASIC)'); continue; }
  const up = f => { const h = f(); for (let i = 0; i < 40 && !/Ready/.test(h.scr()); i++) h.sec(0.25); return h; };
  for (const [n, ks] of cases) {
    const r = [real, ours].map(f => { const h = up(f); T(h, 'PRINT CHR$(6);\r', 0.5); keys(h, ks, 1); return lines(h).slice(1).join(' | '); });
    ok(r[0] === r[1], b + ': ' + n + (r[0] === r[1] ? '' : '\n     real ' + r[0] + '\n     ours ' + r[1]));
  }
  const res = {};
  for (const [w, f] of [['real', real], ['ours', ours]]) {
    const o = res[w] = {}; let h = up(f); T(h, 'MON\r');
    [0x18, 0xfe, 0x55, 0xaa].forEach((v, i) => { h.mz.ram[0xc000 + i] = v; });
    h.mz.tape.blank(); const s = []; h.mz.tape.onsave = m => s.push(m);
    const tp = h.mz.tape, ev = []; let edges = null; const ch = tp.changed.bind(tp), er = tp.endRecording.bind(tp);
    tp.changed = function () { ev.push(h.mz.cpu.t); ch(); }; tp.endRecording = function () { edges = this.recEdges.slice(); er(); };
    for (const l of ['S\r', 'TEST\r', 'C000\r', 'BFFF\r', 'C000\r', 'C00F\r']) T(h, l); h.type('C000'); h.sec(0.3); const ts = h.mz.cpu.t; T(h, '\r', 1);
    for (let i = 0; i < 90 && !s.length; i++) h.sec(0.5);
    const sec = x => (x - ts) / 4e6;   // the deck: CR -> STOP, -> REC, -> the first pulse; the last pulse -> STOP
    o.deck = ev.length >= 3 && edges ? [sec(ev[0]), sec(ev[1]) - sec(ev[0]), sec(edges[0]) - sec(ev[1]), sec(ev[ev.length - 1]) - sec(edges[edges.length - 2])] : null;
    o.mzt = s[0] ? Buffer.from(s[0]) : null; o.S = lines(h).filter(x => x !== '*').slice(-6).join(' | ');
    const tape = (res.real.mzt || o.mzt);
    h = up(f); T(h, 'MON\r'); [0x18, 0xfe, 0x55, 0xaa].forEach((v, i) => { h.mz.ram[0xc000 + i] = v; });
    h.mz.tape.load(tape); T(h, 'V\r'); T(h, '\r', 1); for (let i = 0; i < 30; i++) h.sec(0.5); o.Vok = tail(h, 3);
    h.mz.ram[0xc001] = 0xfd; h.mz.tape.load(tape); T(h, 'V\r'); T(h, 'TEST\r', 1); for (let i = 0; i < 30; i++) h.sec(0.5); o.Vbad = tail(h, 4);
    h.mz.tape.load(tape); T(h, 'L\r'); T(h, 'NOPE\r', 1); for (let i = 0; i < 20; i++) h.sec(0.5); o.Lother = tail(h, 3); brk(h); o.Lbrk = tail(h, 2);
    h.mz.tape.load(tape); T(h, 'L\r'); T(h, 'TEST\r', 1); for (let i = 0; i < 30; i++) h.sec(0.5); o.L = tail(h, 3) + ' PC ' + h.mz.cpu.pc.toString(16) + ' C000 ' + h.hex(0xc000, 4);
    h = up(f); T(h, 'MON\r'); T(h, 'D\r', 0.3); T(h, '0000\r', 0.3); T(h, 'FFFF', 0.1); const t0 = h.mz.cpu.t; h.type('\r'); h.sec(1);
    const rows = lines(h).filter(x => /^[0-9A-F]{4}  /.test(x)); o.drows = rows.length ? parseInt(rows[rows.length - 1], 16) / 8 : 0; o.dt = (h.mz.cpu.t - t0) / 4e6;
  }
  for (const k of ['S', 'Vok', 'Vbad', 'Lother', 'Lbrk', 'L']) ok(res.real[k] === res.ours[k], b + ': tape ' + k.padEnd(6) + ' ' + res.ours[k] + (res.real[k] === res.ours[k] ? '' : '\n     real ' + res.real[k]));
  const a = res.real.mzt, c = res.ours.mzt;
  ok(a && c && a.length === c.length && a.slice(0, 0x18).equals(c.slice(0, 0x18)) && a.slice(0x80).equals(c.slice(0x80)), b + ': S writes the same file (' + (c && c.length) + ' bytes)');
  const d = [res.real.deck, res.ours.deck], f2 = x => x ? x.map(v => v.toFixed(2)).join(' / ') : 'none';
  ok(d[0] && d[1] && d.every(x => x) && d[0].every((v, i) => Math.abs(v - d[1][i]) < 0.1), b + ': S: the deck\'s waits (CR-STOP / STOP-REC / REC-signal / signal-STOP s: real ' + f2(d[0]) + ', ours ' + f2(d[1]) + ')');
  ok(Math.abs(res.ours.drows - res.real.drows) <= 3, b + ': D as fast (rows in 1 s: real ' + res.real.drows + ', ours ' + res.ours.drows + ')');
}
console.log(bad ? 'BASIC2K MON: ' + bad + ' FAILED' : 'BASIC2K MON OK');
process.exit(bad ? 1 : 0);
