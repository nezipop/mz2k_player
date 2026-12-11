// basic2k_realkey_test.js -- 2K BASIC on the real MZ-2000's keyboard wiring (seen on a real machine, 2026-12-04):
//   port E1h's bit 7 is not BREAK alone: with the key strobe off it reads 0 for a key down on bit 7 of ANY row (G, O, W, 7, comma
//   ... and SHIFT+O); BREAK itself is row 3 bit 7 of PIO B (EAh) -- how MZ-1Z001 asks for it.  The player's own board gives
//   BREAK on E1h alone, so this test lays the real wiring over it.  "MON" must be typed (the O ended the line before), the
//   line must not end on its own, and SHIFT+BREAK must still stop a program.
'use strict';
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const src = fs.readFileSync(R + '/basic2k/probe/h2k.js', 'utf8')
  .replace("require(__dirname+'/../../web/js/mz.js')", "require('" + R + "/web/js/mz.js')")
  .replace("require(__dirname+'/../../web/js/keymap.js')", "require('" + R + "/web/js/keymap.js')")
  .replace('function boot(file){const mz=new MZ({seed:1});', 'function boot(file){const mz=new MZ({seed:1});PATCH(mz);');
const m = { exports: {} };
new Function('require', 'module', 'exports', 'PATCH', src)(require, m, m.exports, mz => {
  const orig = mz.portB.bind(mz);
  mz.portB = function () {
    let v = orig(), d = false;
    if (this.e8 & 0x10) d = !!(this.keys[this.e8 & 15] & 0x80);
    else for (let r = 0; r < 11; r++) if (this.keys[r] & 0x80) d = true;
    if (d) v &= ~0x80;
    return v;
  };
});
let bad = 0; const ok = (n, c, i) => { console.log((c ? 'OK   ' : 'FAIL ') + n + (i ? '  ' + i : '')); if (!c) bad++; };
const last = h => h.scr().split('\n').filter(x => x.trim()).slice(-2).map(x => x.trimEnd()).join(' | ');
for (const f of ['2KBASIC.mzt', '2KBASICC.mzt', '2KBASICSD.mzt', '2KBASICCSD.mzt']) {
  const p = R + '/basic2k/out/' + f;
  if (!fs.existsSync(p)) { console.log('skipped ' + f); continue; }
  const h = m.exports.boot(p); h.sec(0.5);
  h.type('MON'); h.sec(0.3);
  ok(f + ': MON typed (O is not BREAK)', /Ready\s*\|?\s*MON$/.test(last(h)) || last(h).endsWith('MON'), last(h));
  h.type('GOWG7,'); h.sec(0.3);
  ok(f + ': G O W G 7 comma typed on the same line', /MONGOWG7,\.?$/.test(h.scr().split('\n').filter(x => x.trim()).pop().trimEnd()), last(h));
  // BREAK (row 3 bit 7) still works: SHIFT+BREAK stops a running program
  const h2 = m.exports.boot(p); h2.sec(0.5);
  for (const l of ['10 I=I+1:PRINT I', '20 GOTO 10', 'RUN']) { h2.type(l + '\r'); h2.sec(0.3); }
  h2.mz.key(11, 4, 1); h2.mz.key(3, 0x80, 1); h2.sec(0.5); h2.mz.key(3, 0x80, 0); h2.mz.key(11, 4, 0); h2.sec(0.5);
  ok(f + ': SHIFT+BREAK stops RUN', /Break/i.test(h2.scr()), last(h2));
}
console.log(bad ? bad + ' FAILED' : 'BASIC2K REAL KEYS OK'); process.exit(bad ? 1 : 0);
