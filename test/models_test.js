// models_test.js -- the machines' table (web/js/models.js, 2026-12-10): every model has a family, a clock and a picture;
//   the MZ made for a model runs at the table's clock and is the MZ-80B (is80b) only in the MZ-80B family; the page
//   takes the MZ's clock from the machine (mz.cpuHz), not from a fixed 4 MHz.
//   node test/models_test.js
'use strict';
const fs = require('fs'), path = require('path');
const { MZModels } = require('../web/js/models.js');
const { MZ } = require('../web/js/mz.js');
const { MZ80K } = require('../web/js/mz80k.js');
const { MZ700 } = require('../web/js/mz700.js');
const R = path.join(__dirname, '..');
let bad = 0;
const ok = (name, c, info) => { console.log((c ? 'OK   ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!c) bad++; };

ok('default model is known', !!MZModels.get(MZModels.DEFAULT), MZModels.DEFAULT);
ok('the six models, in the menu order', MZModels.MODELS.map(m => m.id).join() === 'mz2000,mz2200,mz80b,mz80k,mz1200,mz700');
ok('the 機種 menu: five, without the MZ-1200 (作者, 2026-12-10)', MZModels.MENU.map(m => m.id).join() === 'mz2000,mz2200,mz80b,mz80k,mz700');
ok('a saved MZ-1200 runs as the MZ-80K, an unknown id as the default', MZModels.usable('mz1200') === 'mz80k' && MZModels.usable('mz700') === 'mz700' && MZModels.usable('x') === MZModels.DEFAULT);
for (const m of MZModels.MODELS) {
  const f = MZModels.fam(m.id);
  ok(m.id + ': family ' + m.family, !!f && f.id === m.family && MZModels.family(m.id) === m.family);
  ok(m.id + ': picture (or none yet)', m.art === null || fs.existsSync(path.join(R, 'web', m.art)), m.art);
  if (m.core === 'mz80k') {   // the MZ-80K / MZ-1200 (mz80k.js, 2026-12-10)
    const k = new MZ80K({ model: m.id, seed: 1 });
    ok(m.id + ': MZ80K clock = table', k.cpuHz === m.cpuHz && m.cpuHz === 2000000 && k.model === m.id && MZModels.core(m.id) === 'mz80k');
    ok(m.id + ': its family has a monitor and character ROM row, no IPL', !!f.monSlot && !!f.cgSlot && !f.iplSlot && !MZModels.IPL_FAMILIES.includes(f));
    continue;
  }
  if (m.core === 'mz700') {   // the MZ-700 (mz700.js on the 80K core, 2026-12-10)
    const k = new MZ700({ seed: 1 });
    ok(m.id + ': MZ700 clock = table', k.cpuHz === m.cpuHz && m.cpuHz === 3579545 && k.model === m.id);
    ok(m.id + ': its family has a monitor and a 4 KB character ROM row, no IPL', !!f.monSlot && f.cgSize === 4096 && !f.iplSlot && MZModels.MON_FAMILIES.includes(f));
    continue;
  }
  ok(m.id + ': core mz', m.core === 'mz' && MZModels.core(m.id) === 'mz' && MZModels.IPL_FAMILIES.includes(f));
  const mz = new MZ({ model: m.id, seed: 1 });
  ok(m.id + ': MZ clock = table', mz.cpuHz === m.cpuHz && mz.cpuHz === MZ.CPU_HZ, String(mz.cpuHz));
  ok(m.id + ': is80b only in the MZ-80B family', mz.is80b === (m.family === 'mz80b'));
}
for (const f of MZModels.FAMILIES) {
  ok(f.id + ': its model is in it', MZModels.family(f.model) === f.id);
  ok(f.id + ': fam() of a family id', MZModels.fam(f.id) === f);
}
ok('MZ-2200 is in the MZ-2000 family', MZModels.fam('mz2200').id === 'mz2000');
ok('unknown model: no row, name as it is', MZModels.get('zz') === null && MZModels.name('zz') === 'zz' && MZModels.family('zz') === null);
// the page: no fixed clock left, and models.js loads before mz.js
const ui = fs.readFileSync(path.join(R, 'web/js/ui.js'), 'utf8');
ok('ui.js has no window.MZ.CPU_HZ', !/MZ\.CPU_HZ/.test(ui));
const html = fs.readFileSync(path.join(R, 'web/index.html'), 'utf8');
const im = html.indexOf('js/models.js'), iz = html.indexOf('js/mz.js');
ok('index.html loads models.js before mz.js', im > 0 && im < iz);
const au = fs.readFileSync(path.join(R, 'web/js/audio.js'), 'utf8');
ok('audio.js has no fixed clock', !/=\s*4000000/.test(au));
// the page's title names the machines of the 機種 menu (2026-12-10: MZ-80K and MZ-700 added), the same text everywhere
const sub = MZModels.subtitle();
ok('title order: 80K line first, then by year', MZModels.titleNames() === 'MZ-80K / MZ-700 / MZ-80B / MZ-2000 / MZ-2200' && MZModels.titleNames(true) === '80K / 700 / 80B / 2000 / 2200', MZModels.titleNames());
ok('title: every model of the menu, once', MZModels.TITLE.length === MZModels.MENU.length && MZModels.MENU.every(m => MZModels.TITLE.includes(m)));
ok('index.html <title> = table', html.includes('<title>MZ-2K Player — ' + sub + '</title>'));
ok('index.html header = table (long and short)', html.includes('<small id="subtitle"><span class="tLong">' + sub + '</span><span class="tShort">' + MZModels.subtitle(true) + '</span></small>'));
ok('index.html description names the machines', html.includes('content="MZ-2K Player: シャープ ' + MZModels.titleNames() + ' の'));
ok('manifest description names the machines', fs.readFileSync(path.join(R, 'web/manifest.webmanifest'), 'utf8').includes('"description": "' + MZModels.titleNames() + ' の'));
ok('web/README.md heading = table', fs.readFileSync(path.join(R, 'web/README.md'), 'utf8').startsWith('# MZ-2K Player — ' + sub + '\n'));
ok('README.md = table', fs.readFileSync(path.join(R, 'README.md'), 'utf8').includes('MZ-2K Player(' + sub + ')'));
ok('ui.js fills the header from the table', /\.tLong'\)\.textContent = Models\.subtitle\(\)/.test(ui) && /\.tShort'\)\.textContent = Models\.subtitle\(true\)/.test(ui));
console.log(bad ? 'FAILED ' + bad : 'all OK');
process.exit(bad ? 1 : 0);
