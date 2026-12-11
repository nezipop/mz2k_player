// chkwork.js -- the work variables (NAME EQU BWORK+xxxH ; n) must not overlap, and must end below the program (BWORK+454h: 2K BASIC 80B's
//   work is 4D08h-515Bh, its program at 515Ch as SB-5520's)
const fs = require('fs'), dir = __dirname + '/../src/';
const v = [];
for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.asm')))
  for (const l of fs.readFileSync(dir + f, 'latin1').split('\n')) {
    const m = l.match(/^(\w+)\s+EQU\s+BWORK\+([0-9A-F]+)H\s*(?:;\s*(\d+)(?:\s*x\s*(\d+))?)?/i);
    if (m) v.push({ name: m[1], off: parseInt(m[2], 16), n: +(m[3] || 1) * +(m[4] || 1), f, inv: /\[in VSTK\]/.test(l) });   // "; 9 x 28" = 252 bytes
  }
let bad = 0;
v.sort((a, b) => a.off - b.off);
// [in VSTK]: used only while drawing (no expression then), so inside the value stack VSTK; they must not overlap others
const vs = v.find(x => x.name === 'VSTK');
for (const x of v.filter(x => x.inv)) if (x.off < vs.off || x.off + x.n > vs.off + vs.n) { console.log('[in VSTK] but outside VSTK: ' + x.name); bad++; }
const chk = (a) => { a.sort((p, q) => p.off - q.off); for (let i = 1; i < a.length; i++) if (a[i].off < a[i - 1].off + a[i - 1].n) { console.log('work variables overlap: ' + a[i - 1].name + ' (' + a[i - 1].f + ') and ' + a[i].name + ' (' + a[i].f + ')'); bad++; } };
chk(v.filter(x => !x.inv)); chk(v.filter(x => x.inv));
if (0) for (let i = 1; i < v.length; i++) if (v[i].off < v[i - 1].off + v[i - 1].n) { console.log('work variables overlap: ' + v[i - 1].name + ' (' + v[i - 1].f + ') and ' + v[i].name + ' (' + v[i].f + ')'); bad++; }
const last = v[v.length - 1]; if (last.off + last.n > 0x454) { console.log('work variables reach the program: ' + last.name); bad++; }
process.exit(bad ? 1 : 0);
