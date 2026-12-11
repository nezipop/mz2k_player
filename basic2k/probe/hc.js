// hc.js -- run lines in the real MZ-1Z002 (rom/BASIC_1Z002.mzt, not shipped) or 2K COLOR BASIC; report ports and G-RAM.
//   node probe/hc.js [ours] 'line' 'line' ...   (each line typed directly; ':' joins statements)
const real = require(__dirname + '/h.js'), ours = require(__dirname + '/h2k.js');
function bootC(which) { return which === 'ours' ? ours.boot(__dirname + '/../out/2KBASICC.mzt') : real.boot('BASIC_1Z002.mzt'); }
function state(h) {
  const m = h.mz, cnt = p => { let n = 0; for (const b of m.gram[p]) for (let v = b; v; v &= v - 1) n++; return n; };
  return { f4: m.f4, f5: m.f5, f6: m.f6, f7: m.f7, e8: m.e8, pa: m.pa, n: [0, 1, 2].map(cnt), last: h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.').slice(-2).join(' | ') };
}
function run(h, lines) { const out = []; for (const l of lines) { h.type(l + '\r'); h.sec(0.4 + l.length / 40); for (let i = 0; i < 120 && !/Ready\s*\.?$/.test(h.scr().trimEnd()); i++) h.sec(0.25); out.push([l, state(h)]); } return out; }
module.exports = { bootC, state, run };
if (require.main === module) {
  const a = process.argv.slice(2), which = a[0] === 'ours' ? a.shift() : 'real';
  const h = bootC(which); console.log('start', JSON.stringify(state(h)));
  for (const [l, s] of run(h, a)) console.log(l.padEnd(28), 'F4', s.f4.toString(16), 'F5', s.f5.toString(16), 'F6', s.f6.toString(16), 'F7', s.f7.toString(16), 'E8', s.e8.toString(16), 'dots', s.n.join('/'), '|', s.last);
}
// colour of dot x, y (GN: 320 wide) -> 0-7
function col(h, x, y, gh) { const m = h.mz, X = gh ? x : 2 * x, o = y * 80 + (X >> 3), b = 1 << (X & 7); return (m.gram[0][o] & b ? 1 : 0) | (m.gram[1][o] & b ? 2 : 0) | (m.gram[2][o] & b ? 4 : 0); }
module.exports.col = col;
