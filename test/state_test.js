// state_test.js -- a state save / load goes on exactly as the machine would have: run, save, run on (A);
//   load into a new machine, run on the same time (B); RAM, V-RAM, G-RAM, the CPU, the speaker's changes must be the same.
//   Saved at: games from the demo disks, in the middle of a disk read, in the middle of tape loads (testsw/, the user's
//   software, when it is there; a recorded .mtw part too).
'use strict';
const fs = require('fs');
const { MZ } = require('../web/js/mz.js');
const MZState = require('../web/js/state.js');
const W = __dirname + '/../web/demo/', S = __dirname + '/../testsw/';

function look(mz, ev) {
  const c = mz.cpu, h = s => require('crypto').createHash('md5').update(s).digest('hex').slice(0, 8);
  return [c.t, c.pc, c.sp, c.a, c.f, c.b, c.c, c.d, c.e, c.h, c.l, c.ix, c.iy, c.r, c.iff1,
    h(mz.ram), h(mz.txt), h(mz.gram[0]), h(mz.gram[1]), h(mz.gram[2]), mz.tape.now(c.t), ev.length, h(Buffer.from(ev.join(',')))].join(' ');
}
async function check(name, make, until, after) {
  const a = make(); until(a);
  const bytes = await MZState.save(a, { note: name });
  const evA = []; a.onspeaker = (t, v) => evA.push(t, v);
  a.run(after * 4e6);
  const st = await MZState.read(bytes);
  const b = new MZ({ model: st.meta.model, planes: st.meta.planes, seed: 99 });
  MZState.apply(b, st);
  const evB = []; b.onspeaker = (t, v) => evB.push(t, v);
  b.run(after * 4e6);
  const la = look(a, evA), lb = look(b, evB), ok = la === lb && st.extra.note === name;
  console.log((ok ? 'OK  ' : 'NG  ') + name + '  (' + (bytes.length / 1024).toFixed(0) + ' KB)' + (ok ? '' : '\n  A ' + la + '\n  B ' + lb));
  return ok;
}
(async () => {
  let ok = true;
  const disk = (f, model) => () => { const m = new MZ({ model: model || 'mz2000', seed: 3 }); m.fdc.insert(0, fs.readFileSync(W + f), f); return m; };
  ok = await check('XELA BLADE (game running)', disk('XELABLADE.d88'), m => m.run(8 * 4e6), 4) && ok;
  ok = await check('WIREGATE', disk('WIREGATE.d88'), m => m.run(8 * 4e6), 4) && ok;
  ok = await check('LIMIT OVER', disk('LIMITOVER.d88'), m => m.run(10 * 4e6), 4) && ok;
  ok = await check('リーベル戦記', disk('LIEBEL.d88'), m => m.run(9 * 4e6), 4) && ok;
  ok = await check('リーベル戦記, in the middle of a disk read', disk('LIEBEL.d88'), m => {
    m.run(1.2 * 4e6);
    for (let i = 0; i < 400000 && !(m.fdc.buf && !m.fdc.writing && m.fdc.pos > 10 && m.fdc.pos < 200 && m.fdc.buf === (m.fdc.cur && m.fdc.cur.data)); i++) m.run(100);
    if (!m.fdc.buf) throw new Error('no disk read found');
  }, 5) && ok;
  if (fs.existsSync(S + 'SB5510.mzf')) {
    ok = await check('MZ-80B: SB-5510 in the middle of its tape load', () => { const m = new MZ({ model: 'mz80b', seed: 3 }); m.tape.load(fs.readFileSync(S + 'SB5510.mzf')); return m; }, m => m.run(12 * 4e6), 20) && ok;
  }
  if (fs.existsSync(S + 'HYDLIDE.mzt')) {
    ok = await check('tape game in the middle of its load', () => { const m = new MZ({ model: 'mz2000', seed: 3 }); m.tape.load(fs.readFileSync(S + 'HYDLIDE.mzt')); return m; }, m => m.run(15 * 4e6), 15) && ok;
  }
  const mtw = [S + 'F2.mtw', '/home/claude/mtw/F2.mtw'].find(f => fs.existsSync(f)) || '';
  if (fs.existsSync(mtw)) {
    ok = await check('.mtw: in the recorded part', () => { const m = new MZ({ model: 'mz2000', seed: 3 }); m.tape.load(fs.readFileSync(mtw)); return m; }, m => m.run(80 * 4e6), 10) && ok;
  }
  console.log(ok ? 'ALL OK' : 'SOME NG');
  process.exit(ok ? 0 : 1);
})();
