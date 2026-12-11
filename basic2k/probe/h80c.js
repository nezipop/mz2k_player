// h80c.js -- run lines on the real SB-5520 (testsw/, not shipped) and report the ports and G-RAM
//   node basic2k/probe/h80c.js 'line' 'line' ...
const h80 = require(__dirname + '/h80.js');
function state(h) { const m = h.mz, cnt = p => { let n = 0; for (const b of m.gram[p]) for (let v = b; v; v &= v - 1) n++; return n; };
  return { e8: m.e8.toString(16), f4: m.f4.toString(16), pa: (m.pa !== undefined ? m.pa : 0).toString(16), n: [0, 1].map(cnt).join('/'), last: h.scr().split('\n').filter(x => x.trim() && x.trim() !== '.').slice(-2).join(' | ') }; }
function run(h, lines) { const out = []; for (const l of lines) { h.type(l + '\r'); h.sec(0.4 + l.length / 40); for (let i = 0; i < 120 && !/Ready\s*\.?$/.test(h.scr().trimEnd()); i++) h.sec(0.25); out.push([l, state(h)]); } return out; }
module.exports = { state, run };
if (require.main === module) { const h = h80.boot(process.env.B80 || 'SB5520.mzt'); console.log('start', JSON.stringify(state(h)));
  for (const [l, s] of run(h, process.argv.slice(2))) console.log(l.padEnd(30), 'E8', s.e8, 'F4', s.f4, 'PA', s.pa, 'dots', s.n, '|', s.last); }
