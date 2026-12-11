// check_public.js -- what tools/export_public.sh would publish, checked by rule (no ROM needed, so it runs in CI too):
//   - no data file named like Sharp's ROMs / BASIC (IPL, FONT / CG, BASIC*.mzt, MZ-1Z00x, SB-55xx, *.rom, *.bin, *.dat)
//   - only the kinds of files the page is made of: text (html js css md txt json webmanifest py, .nojekyll), the pictures
//     under icons/ and img/, and the demo software under demo/
//   - every file in demo/ is one the page offers (index.html data-demo / data-demotape): no stray software slips in
//   Not checked here: that no 16 bytes of the real IPL / BASIC appear in the files (that needs the ROMs; check it by hand
//   before an export).   node tools/check_public.js
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const R = path.join(__dirname, '..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mzpub-'));
cp.execFileSync('sh', [path.join(R, 'tools', 'export_public.sh'), dir], { stdio: 'ignore' });
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.name === '.git') continue; if (e.isDirectory()) walk(f); else files.push(path.relative(dir, f).split(path.sep).join('/')); } })(dir);
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
// (the demo strip is made by js/ui.js from its DEMOS list; older markup with data-demo is still read)
const uijs = fs.readFileSync(path.join(dir, 'js', 'ui.js'), 'utf8');
const offered = new Set([...html.matchAll(/data-demo(?:tape)?="([^"]+)"/g)].map(m => m[1]).concat([...uijs.matchAll(/\b(?:disk|tape): '(demo\/[^']+)'/g)].map(m => m[1])));
for (const m of uijs.matchAll(/img: '([a-z0-9_]+)'/g)) if (!fs.existsSync(path.join(dir, 'img', 'demo', m[1] + '.jpg'))) { console.log('NG img/demo/' + m[1] + '.jpg: the demo strip needs it'); process.exitCode = 1; }
const TEXT = /\.(html|js|css|md|txt|json|webmanifest|py)$|(^|\/)\.nojekyll$/i, PIC = /^(icons|img)\/.+\.(png|jpe?g|webp|svg)$/i, DEMO = /^demo\/[^/]+\.(d88|mzt)$/i;
const SHARP = /(^|\/)(ipl|font|cg|char|basic[^/]*\.mzt|mz-?1z0|sb-?55)[^/]*$|\.(rom|bin|dat)$/i;
const bad = [];
for (const f of files) {
  if (!TEXT.test(f) && SHARP.test(f)) bad.push(f + ': named like a Sharp ROM / BASIC');
  if (!(TEXT.test(f) || PIC.test(f) || DEMO.test(f))) bad.push(f + ': not a kind of file the page is made of');
  if (DEMO.test(f) && !offered.has(f)) bad.push(f + ': in demo/ but not offered by the page');
}
for (const d of offered) if (!files.includes(d)) bad.push(d + ': offered by the page but missing');
fs.rmSync(dir, { recursive: true, force: true });
console.log(files.length + ' files, ' + offered.size + ' demos');
for (const b of bad) console.log('NG ' + b);
console.log(bad.length ? 'PUBLIC CHECK: NG' : 'PUBLIC CHECK OK');
process.exit(bad.length ? 1 : 0);
