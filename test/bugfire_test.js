// bugfire_test.js -- BUG FIRE (MTW: MONITOR TS-2000 as MZT, the game as a recording).  Needs testsw/BUG_FIRE.mtw.
//   1. MONITOR TS-2000's header says C000h / 0123h but it is code for 0000h: the IPL loads it to 0000h (Tape.iplStyle)
//   2. the recording ends right after the last bit; its loader waits for one more edge (the gap after a recording)
//   Both IPLs (built-in, and rom/IPL.ROM with C pressed at the menu): the game asks GREEN [1] / COLOR [7].
'use strict';
const fs = require('fs'), path = require('path'), { MZ } = require('../web/js/mz.js');
const top = path.join(__dirname, '..'), mtw = path.join(top, 'testsw/BUG_FIRE.mtw'), iplf = path.join(top, 'rom/IPL.ROM');
if (!fs.existsSync(mtw)) { console.log('skip (no testsw/BUG_FIRE.mtw)'); process.exit(0); }
const scr = mz => { let t = ''; for (let i = 0; i < 2000; i++) { const c = mz.txt[i]; t += c >= 32 && c < 127 ? String.fromCharCode(c) : ' '; } return t; };
let ok = true;
for (const rom of [null, fs.existsSync(iplf) ? fs.readFileSync(iplf) : undefined]) {
  if (rom === undefined) continue;
  const mz = new MZ({ model: 'mz2000', seed: 7, ipl: rom });
  mz.tape.load(fs.readFileSync(mtw), true);
  if (rom) { mz.run(4e6 * 3); mz.key(4, 8, 1); mz.run(4e6 * 0.2); mz.key(4, 8, 0); }
  let t = 0; while (t < 260 && !/COLOR \[7\]/.test(scr(mz))) { mz.run(4e6 * 2); t += 2; }
  const good = /COLOR \[7\]/.test(scr(mz));
  console.log((rom ? 'IPL ROM' : 'built-in IPL') + ': ' + (good ? 'game started at ' + (mz.cpu.t / 4e6).toFixed(0) + ' s' : 'NG, pc ' + mz.cpu.pc.toString(16)));
  ok = ok && good;
}
console.log(ok ? 'BUG FIRE OK' : 'BUG FIRE NG');
