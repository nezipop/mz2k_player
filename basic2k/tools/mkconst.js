// mkconst.js -- the math constants for 2K BASIC in the 5-byte number format (src/const.inc)
function pack(v) {
  if (v === 0) return [0x80, 0, 0, 0, 0];
  const s = v < 0 ? 0 : 0x80; v = Math.abs(v);
  let e = Math.floor(Math.log2(v)) + 1; let m = v / 2 ** e;
  if (m >= 1) { m /= 2; e++; } if (m < 0.5) { m *= 2; e--; }
  let M = Math.round(m * 2 ** 32); if (M >= 2 ** 32) { M /= 2; e++; }
  return [s | ((e + 0x40) & 0x7f), M & 255, (M >>> 8) & 255, (M >>> 16) & 255, (M >>> 24) & 255];
}
const fact = n => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; };
const C = {
  FLN2: Math.LN2, FLOG2E: Math.LOG2E, FSQRH: Math.SQRT1_2, FLN10I: 1 / Math.LN10, FPI: Math.PI, FPI2: Math.PI / 2, FPI6: Math.PI / 6,
  F2PI: 2 * Math.PI, F2PII: 1 / (2 * Math.PI), FSQR3: Math.sqrt(3), FTAN15: Math.tan(Math.PI / 12), FEXPMX: 43.668, FEXPMN: -44.4,
  F6: 6, FRNDS: 13303 / 2 ** 16 + 2573 / 2 ** 32 + 2 ** -34,   // MZ-1Z001's RND(0) (0.20298827 and one more bit: read from it)
  F23: 23,
};
const out = ['; const.inc -- made by tools/mkconst.js (do not edit)'];
for (const k in C) out.push(k + ':\tDB\t' + pack(C[k]).map(b => '0' + b.toString(16).toUpperCase().padStart(2, '0') + 'H').join(',') + '\t; ' + C[k]);
// polynomials (Horner: highest power first), count first
const poly = (name, cs) => { out.push(name + ':\tDB\t' + cs.length); for (const c of cs) out.push('\tDB\t' + pack(c).map(b => '0' + b.toString(16).toUpperCase().padStart(2, '0') + 'H').join(',') + '\t; ' + c); };
poly('PLN', [1 / 11, 1 / 9, 1 / 7, 1 / 5, 1 / 3, 1]);                      // in t^2, times t, times 2
poly('PEXP', [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(n => 1 / fact(n)));  // in z
poly('PSIN', [17, 15, 13, 11, 9, 7, 5, 3, 1].map(n => ((n - 1) / 2 % 2 ? -1 : 1) / fact(n))); // in x^2, times x
poly('PATN', [13, 11, 9, 7, 5, 3, 1].map(n => ((n - 1) / 2 % 2 ? -1 : 1) / n));             // in x^2, times x
require('fs').writeFileSync(__dirname + '/../src/const.inc', out.join('\n') + '\n');
console.log('src/const.inc');
