// wtrace.js -- node -r ./probe/wtrace.js test/xxx_test.js : which bytes of 1000h-12FFh and 4D00h-6200h each of our BASICs writes while a
//   test runs (by the name in the MZT header: "2K BASIC", "2K COLOR BASIC", "2K BASIC 80B", "2K BASIC SD", "2K COLOR BAS SD").
//   The sets are merged into probe/writes.json (tools/mkmanual.js takes the free areas out of what was written).
const fs = require('fs'), path = require('path');
const mzmod = require(path.join(__dirname, '../../web/js/mz.js'));
const Orig = mzmod.MZ;
const sets = {};
class MZT extends Orig {
  constructor(o) {
    super(o);
    const self = this; let id = null;
    const tl = this.tape.load.bind(this.tape);
    this.tape.load = function (buf, ...r) { if (id === null && buf && buf.length > 20) id = Buffer.from(buf.slice(1, 17)).toString('latin1').replace(/[\r\0 ]+$/, ''); return tl(buf, ...r); };
    const wr = this.cpu.m.wr;
    this.cpu.m.wr = function (a, v) { if (id && ((a >= 0x1000 && a < 0x1300) || (a >= 0x4D00 && a < 0x6300))) (sets[id] || (sets[id] = new Set())).add(a); return wr.call(this, a, v); };
  }
}
mzmod.MZ = MZT;
process.on('exit', () => {
  const f = path.join(__dirname, 'writes.json');
  let all = {}; try { all = JSON.parse(fs.readFileSync(f)); } catch (e) {}
  for (const k in sets) { const u = new Set(all[k] || []); for (const a of sets[k]) u.add(a); all[k] = [...u].sort((p, q) => p - q); }
  fs.writeFileSync(f, JSON.stringify(all));
});
