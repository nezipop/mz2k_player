// tape_ff_apss_test.js -- the deck's FF, APSS, auto play and auto rewind (2026-12-01; MZ-2000 / MZ-2200 owner's manual:
//   E0h bit 7 APSS, bit 6 auto play, bit 5 auto rewind, low = on; FF / REW / PLAY / STOP are low pulses).  A tape of
//   three files; the MZ-80B does not act on FF and has none of the three.  Through the machine's port E0h.
//   node test/tape_ff_apss_test.js
'use strict';
const fs = require('fs'), path = require('path');
const { MZ } = require('../web/js/mz.js');
const R = path.join(__dirname, '..');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!c) bad++; };
const v = fs.readFileSync(R + '/test/hw/VRAMTEST.mzt');
const S = 4e6, near = (a, b, e) => Math.abs(a - b) <= (e || 4000);
function machine(model) {
  const mz = new MZ({ model: model || 'mz2000', seed: 3 });
  mz.tape.load(v); mz.tape.load(v, true); mz.tape.load(v, true);
  mz.iplPending = false; mz.iplMode = false;
  return mz;
}
// a low pulse on bit b of E0h with the levels `rest` (FFh = nothing on), as the MZ-2000 makes them
const pulse = (mz, b, rest) => { rest = rest === undefined ? 0xFF : rest; mz.outp(0xE0, rest & ~(1 << b)); mz.cpu.t += 40; mz.outp(0xE0, rest); };
const STOP = 3, PLAY = 2, FF = 1, REW = 0;
const tp = mz => mz.tape, pos = mz => tp(mz).now(mz.cpu.t), wait = (mz, s) => { mz.cpu.t += Math.round(s * S); mz.tape.update(mz.cpu.t); };
let mz = machine(); const tr = tp(mz).track, total = tr.total, at = tr.fileAt;
console.log('tape', (total / S).toFixed(1) + ' s, files at ' + at.map(x => (x / S).toFixed(1)).join(' / '));
// FF to the end
pulse(mz, FF); ok('FF winds', tp(mz).winding && tp(mz).windDir === 1);
wait(mz, total / S / 8 / 2); ok('half way after half the time', near(pos(mz), total / 2, S * 0.01), (pos(mz) / S).toFixed(1) + ' s');
wait(mz, total / S / 8); ok('at the end, stopped', !tp(mz).winding && pos(mz) === total && !tp(mz).playing);
ok('E1h: the end of the tape (bit 3 = 0)', !(mz.inp(0xE1) & 0x08));
// STOP during FF
mz = machine(); pulse(mz, FF); wait(mz, 1); pulse(mz, STOP); ok('STOP in FF: 8 s of tape in 1 s', near(pos(mz), 8 * S, 1000) && !tp(mz).winding, (pos(mz) / S).toFixed(2));
// APSS + FF: the next program, stopped (auto play off)
mz = machine(); const apss = 0x7F; mz.outp(0xE0, apss);
pulse(mz, FF, apss); wait(mz, 60); ok('APSS FF: stops before program 2', near(pos(mz), at[1] - 2e6) && !tp(mz).playing, (pos(mz) / S).toFixed(2) + ' s');
pulse(mz, FF, apss); wait(mz, 60); ok('APSS FF again: before program 3', near(pos(mz), at[2] - 2e6));
pulse(mz, FF, apss); wait(mz, 60); ok('APSS FF at the last: to the end', pos(mz) === total);
// APSS + REW: back program by program
pulse(mz, REW, apss); wait(mz, 60); ok('APSS REW from the end: before program 3', near(pos(mz), at[2] - 2e6));
pulse(mz, REW, apss); wait(mz, 60); ok('APSS REW again: before program 2', near(pos(mz), at[1] - 2e6));
pulse(mz, REW, apss); wait(mz, 60); ok('APSS REW again: the start', pos(mz) === 0);
// APSS + auto play: plays from before program 2, and the signal is there
mz = machine(); const ap = 0x3F; mz.outp(0xE0, ap); pulse(mz, FF, ap);
const te = tp(mz).windEndT(); wait(mz, (te - mz.cpu.t) / S + 1);
ok('APSS + auto play: playing after the search', tp(mz).playing && near(tp(mz).since, te, 2), (pos(mz) / S).toFixed(2) + ' s');
{ let edges = 0, last = -1; for (let i = 0; i < 4000; i++) { mz.cpu.t += 100; const b = mz.inp(0xE1) & 0x40; if (last >= 0 && b !== last) edges++; last = b; } ok('and program 2\'s leader is read', edges > 100, edges + ' edges in 0.1 s'); }
// REW to the start with auto play
mz = machine(); pulse(mz, PLAY); wait(mz, 5); mz.outp(0xE0, 0xBF); pulse(mz, REW, 0xBF); wait(mz, 1);
ok('REW + auto play: plays from the start', tp(mz).playing && pos(mz) < 1.1 * S && pos(mz) > 0.3 * S, (pos(mz) / S).toFixed(2));
// auto rewind at the end
mz = machine(); mz.outp(0xE0, 0xDF); pulse(mz, PLAY, 0xDF); wait(mz, total / S + 1);
ok('auto rewind: rewinding after the end', tp(mz).winding && tp(mz).windDir === -1);
wait(mz, total / S / 8); ok('then stopped at the start', !tp(mz).winding && pos(mz) === 0 && !tp(mz).playing);
mz = machine(); mz.outp(0xE0, 0x9F); pulse(mz, PLAY, 0x9F); wait(mz, total / S * 9 / 8 + 1);
ok('auto rewind + auto play: playing from the start again', tp(mz).playing && pos(mz) < 2 * S, (pos(mz) / S).toFixed(2));
// nothing on: play to the end and stop there (as before)
mz = machine(); pulse(mz, PLAY); wait(mz, total / S + 1); mz.inp(0xE1);
ok('levels off: plays to the end and stops', !tp(mz).playing && !tp(mz).winding);
// MZ-80B: FF not acted on, levels ignored (its port A rests at 12h)
mz = machine('mz80b'); mz.outp(0xE0, 0x12); mz.outp(0xE0, 0x10); mz.outp(0xE0, 0x12); wait(mz, 2);
ok('MZ-80B: FF does nothing', !tp(mz).winding && pos(mz) === 0);
mz.outp(0xE0, 0x16); mz.outp(0xE0, 0x12); wait(mz, total / S + 1); mz.inp(0xE1);
ok('MZ-80B: PLAY to the end, no auto rewind (bit 5 low at rest)', !tp(mz).winding && !tp(mz).playing);
// a state keeps a wind in progress
(async () => {
  const St = require('../web/js/state.js');
  mz = machine(); mz.outp(0xE0, 0x3F); pulse(mz, FF, 0x3F); wait(mz, 1);
  const b = await St.save(mz, {}); const st = await St.read(b);
  const m2 = new MZ({ model: 'mz2000', seed: 3 }); St.apply(m2, st);
  wait(mz, 30); wait(m2, 30);
  ok('a state in the middle of an APSS search goes on the same', pos(mz) === pos(m2) && mz.tape.playing === m2.tape.playing && m2.tape.playing, (pos(m2) / S).toFixed(2));
  console.log(bad ? bad + ' FAILED' : 'TAPE FF APSS OK');
})();
