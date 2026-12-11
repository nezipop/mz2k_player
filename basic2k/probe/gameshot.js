// gameshot.js -- LOAD a BASIC (+ machine code) game on MZ-1Z001 and 2K BASIC, RUN, press keys, take screenshots
//   node basic2k/probe/gameshot.js BAS.mzt [ML.mzt|-] --at 60,120 [--keys SPACE@70] [--color] [--c2: MZ-1Z002 and 2K COLOR BASIC]
'use strict';
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..', '..');
const { png } = require(R + '/test/run.js'); require(R + '/web/js/keymap.js'); const K = globalThis.MZKEYS;
const font = { rom: fs.readFileSync(R + '/rom/FONT.ROM') };
const a = process.argv.slice(2), files = a.filter(x => !x.startsWith('--') && !/^[\d,]+$/.test(x) && !/@/.test(x));
const opt = n => { const i = a.indexOf('--' + n); return i < 0 ? '' : a[i + 1]; };
const at = (opt('at') || '60').split(',').map(Number), keys = (opt('keys') || '').split(',').filter(x => x).map(k => { const [n, t] = k.split('@'); return { n, t: +t }; });
const rb = {}; K.NAMES.forEach((r, row) => r.forEach((n, bit) => { if (n && !(n in rb)) rb[n] = [row, bit]; }));
for (const [tag, f] of [['real', 'h.js'], ['ours', 'h2k.js']]) {
  const h = a.includes('--c2') ? require(R + '/basic2k/probe/hc.js').bootC(tag) : require(R + '/basic2k/probe/' + f).boot();
  h.mz.tape.load(Buffer.concat(files.filter(x => x !== '-').map(x => fs.readFileSync(path.resolve(R, x)))));
  h.type('LOAD\r'); for (let i = 0; i < 300 && !/Ready\s*\.?\s*$/.test(h.scr().split('\n').filter(x => x.trim()).slice(-1)[0] || ''); i++) h.sec(1);
  h.type('RUN\r'); let t = 0; const ev = [...at.map(x => ({ shot: x })), ...keys.map(k => ({ key: k.n, t: k.t, shotT: k.t }))].map(e => ({ ...e, time: e.shot !== undefined ? e.shot : e.t })).sort((x, y) => x.time - y.time);
  for (const e of ev) {
    if (e.time > t) { h.sec(e.time - t); t = e.time; }
    if (e.key) { const [r, b] = rb[e.key]; h.mz.key(r, 1 << b, 1); h.sec(0.15); h.mz.key(r, 1 << b, 0); t += 0.15; }
    else { const px = new Uint32Array(640 * 400); h.mz.render400(px, font, a.includes('--color') ? 'color' : 'green'); const fn = '/tmp/' + path.basename(files[0], '.mzt') + '_' + tag + '_' + e.shot + '.png'; png(fn, 640, 400, px); console.log(fn, '|', h.scr().split('\n').filter(x => x.trim()).slice(-2).join(' / ')); }
  }
}
