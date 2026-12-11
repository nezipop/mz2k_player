// zasm_test.js -- tools/zasm.js (the player's own Z80 assembler) gives the same bytes as z80as:
//   1. test/zasm/all.asm (every documented instruction, data and expressions) against all.hex, z80as's bytes for it
//   2. 2K BASIC (basic2k/src, the MZ-1Z001 build and the MZ-80B build) against the bytes the page carries
//      (web/js/basic2k.js, made by z80as).  The COLOR builds are left out: they have `ADD A,COCT AND 0FFH`, which
//      z80as reads as two statements and zasm refuses (see the error test below)
//   3. errors: a name not defined, a relative jump too far, a name defined twice, a word operator
//   node test/zasm_test.js
'use strict';
const fs = require('fs'), path = require('path');
const { assemble, AsmError } = require('../tools/zasm.js');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'ok   ' : 'FAIL ') + name + (info ? ' (' + info + ')' : '')); if (!c) bad++; };
const firstDiff = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return i; return -1; };

// 1. every instruction
{
  const r = assemble(path.join(__dirname, 'zasm', 'all.asm'));
  const want = Buffer.from(fs.readFileSync(path.join(__dirname, 'zasm', 'all.hex'), 'utf8').replace(/\s+/g, ''), 'hex');
  const d = firstDiff(r.bytes, want);
  ok('all.asm: the same ' + want.length + ' bytes as z80as', d < 0 && r.start === 0x1000,
    d < 0 ? '' : 'first difference at ' + (r.start + d).toString(16) + 'h: ' + (r.bytes[d] || 0).toString(16) + ' / ' + (want[d] || 0).toString(16));
}

// 2. 2K BASIC
require(path.join(__dirname, '..', 'web', 'js', 'basic2k.js'));
for (const [name, g, inc] of [['2K BASIC', 'MZBASIC2K', [0, 0, 0, 0]], ['2K BASIC 80B', 'MZBASIC2KB', [0, 0, 1, 0]]]) {
  const [COLOR, SHIFT, MZ80B, SD] = inc;
  const buildInc = 'COLOR\tEQU\t' + COLOR + '\nSHIFT\tEQU\t' + SHIFT + '\nMZ80B\tEQU\t' + MZ80B + '\nSD\tEQU\t' + SD + '\n';
  const r = assemble(path.join(__dirname, '..', 'basic2k', 'src', '2kbasic.asm'), { files: { 'build.inc': buildInc } });
  const want = globalThis[g].bytes(), d = firstDiff(r.bytes, want);
  ok(name + ': the same ' + want.length + ' bytes as z80as made (web/js/basic2k.js)', d < 0, d < 0 ? '' : 'first difference at ' + d.toString(16) + 'h');
}

// 3. errors
const err = (name, src, re) => {
  const f = path.join(require('os').tmpdir(), 'zasm_err_' + process.pid + '.asm');
  fs.writeFileSync(f, src);
  let msg = null;
  try { assemble(f); } catch (e) { if (!(e instanceof AsmError)) throw e; msg = e.message; }
  fs.unlinkSync(f);
  ok('error: ' + name, msg !== null && re.test(msg), msg || 'no error');
};
err('a name not defined', '\tORG 0\n\tJP NOWHERE\n', /:2: not defined: NOWHERE/);
err('a relative jump too far', '\tORG 0\nTOP:\tDS 200\n\tJR TOP\n', /:3: relative jump out of range/);
err('a name defined twice', '\tORG 0\nX:\tNOP\nX:\tNOP\n', /:3: defined twice: X/);
err('a word operator (z80as reads it as a second statement)', 'C\tEQU 1234H\n\tORG 0\n\tADD A,C AND 0FFH\n', /:3: write AND as a sign/);
err('an address written twice', '\tORG 0\n\tNOP\n\tORG 0\n\tNOP\n', /:4: address 0h written twice/);
err('a byte out of range', '\tORG 0\n\tLD A,300\n', /:2: out of a byte/);

console.log(bad ? 'FAILED: ' + bad : 'zasm: all OK');
process.exit(bad ? 1 : 0);
