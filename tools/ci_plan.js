#!/usr/bin/env node
// ci_plan.js -- which CI tests belong to which group, and which groups a change needs.
//   node tools/ci_plan.js tests GROUP|A+B|all  -> the test names, space separated (test/ci.sh uses this)
//   node tools/ci_plan.js plan < files.txt     -> JSON array of the groups to run for those changed files
//   node tools/ci_plan.js groups               -> JSON array of every group
//   node tools/ci_plan.js shards [all] < files -> the groups to run, packed into CI jobs: JSON array like ["ui_a+kb", ...]
//   node tools/ci_plan.js romtests GROUP|A+B|all -> the tests of those groups that need Sharp ROMs or received software
//                                                (tools/rom_tests.sh runs them where the files are; CI skips them)
// Why shards: GitHub bills every job rounded UP to a whole minute (plus ~15 s of setup), so 12 jobs of 20-150 s cost
//   ~24 billed minutes for ~15 minutes of tests.  Packing the groups into jobs of about SHARD_S seconds costs ~16-17.
// A new test goes into one group below (test/ci.sh runs `all` by default and refuses unknown names in groups).
'use strict';
const GROUPS = {
  emu: 'fdc_select_test models_test guess_model_test mon80k_test mon700_test mz80k_test mz700_test vwait700_test ipl_kind_test state_test ext_devices_test tape_ff_apss_test lockstep_liebel bugfire_test kanji_rom_test kb_race rom_autotape_test sheath_disk_test sheath_test ipl_menu_test',
  basic: 'zasm_test basic2k_mon_test basic2k_realkey_test basic2k_nodata_test basic2k_80b_test basic2k_arith_test basic2k_color_test basic2k_cspeed_test basic2k_entry_test basic2k_fixes_test basic2k_graph_test basic2k_input_test basic2k_keys_test basic2k_literal_test basic2k_misc_test basic2k_music_test basic2k_print_test basic2k_printer_test basic2k_run_test basic2k_sd_test basic2k_speed_test basic2k_store_test basic2k_tape_test basic2k_ui_test tape_wavforms_test',
  kb: 'kb_kana_test kb_shift_test kb_stale_test kb_stuck_fuzz kb_stuck_real kb_us_test osk_keys_test mze_test cas_test spy_test tape_note_test green_note_test sheath_ui_test sheath_disk_ui_test audio_unlock_test realkb_test pcosk_test vol_test bar_test pcbar_test touch_test',
  autosave: 'autosave_test',                // 109 s of waiting for the game to run: alone, so nothing queues behind it
  autosave2: 'ui_polish_test pwa_test',
  demo: 'demo_check',                       // 91 s, the same
  demo2: 'browser_check',
  pad: 'pad_test pad_size_test pad_free_test pad_presets_test pad_finish_test',
  pad2: 'pad_touch_test gamepad_test pad_num_default_test game_settings_test speed_sound_test',
  ui_a: 'url_demo_test demo_version_test demo_groups_test model_switch_test mz80k_ui_test mz700_ui_test basic_note_k_test reset_test reset_all_test layout_b_test eject_test zip_test',
  ui_c: 'osk_labels_test',
  ui_b: 'scanline_test machine_art_test fold_test disk_open_drive1_test crisp_test ext_ui_test screen_fit_test usability_test land_test tablet_land_test',
};
const ALL = Object.keys(GROUPS);
// The CI tests that check something only with files that cannot be in the repository (rom*/ = the user's Sharp ROMs,
//   testsw/ = software received from others).  Without them they skip all or part of their checks; CI passes anyway.
//   The value says what they look for (tools/rom_tests.sh prints it when a file is missing).
const ROM_TESTS = {
  basic2k_80b_test: 'testsw/SB5520.mzt', basic2k_arith_test: 'rom/BASIC.mzt', basic2k_color_test: 'rom/BASIC_1Z002.mzt',
  basic2k_cspeed_test: 'rom/BASIC_1Z002.mzt', basic2k_entry_test: 'rom/BASIC.mzt',
  basic2k_fixes_test: 'rom/BASIC.mzt rom/BASIC_1Z002.mzt testsw/BlackOnion.cas', basic2k_graph_test: 'rom/BASIC.mzt',
  basic2k_input_test: 'rom/BASIC.mzt', basic2k_keys_test: 'rom/BASIC.mzt', basic2k_literal_test: 'rom/BASIC.mzt',
  basic2k_misc_test: 'rom/BASIC.mzt', basic2k_mon_test: 'rom/BASIC.mzt rom/BASIC_1Z002.mzt testsw/SB5520.mzt',
  basic2k_music_test: 'rom/BASIC.mzt', basic2k_print_test: 'rom/BASIC.mzt', basic2k_printer_test: 'rom/BASIC.mzt',
  basic2k_run_test: 'rom/BASIC.mzt', basic2k_speed_test: 'rom/BASIC.mzt', basic2k_store_test: 'rom/BASIC.mzt',
  basic2k_tape_test: 'rom/BASIC.mzt testsw/basic/', basic2k_ui_test: 'testsw/basic/',
  mon80k_test: 'rom80k/ (SP-1002)', mon700_test: 'rom700/ (a 700 monitor)', mz80k_test: 'rom80k/', mz700_test: 'rom700/',
  ipl_kind_test: 'rom/IPL.ROM rom2200/IPL.ROM rom80b/IPL.rom', ipl_menu_test: 'rom/IPL.ROM (mz80b, mz2200: tools/rom_tests.sh)',
  state_test: 'testsw/SB5510.mzf testsw/HYDLIDE.mzt testsw/F2.mtw', ext_devices_test: 'rom/BASIC.mzt rom/IPL.ROM rom80b/IPL.rom testsw/SB5520.mzt',
  bugfire_test: 'rom/IPL.ROM testsw/BUG_FIRE.mtw', kanji_rom_test: 'rom/KANJI.ROM rom/KANJIDIC.ROM',
  rom_autotape_test: 'rom/IPL.ROM rom80b/IPL.rom testsw/RUPTUS.mzt', sheath_disk_test: 'testsw/MZ-2000_S-OS_SWORD_J1300.d88',
  sheath_test: 'testsw/PAQLEE.MZT', mze_test: 'testsw/*.mze', cas_test: 'rom/BASIC_1Z002.mzt testsw/BlackOnion.cas',
  spy_test: 'rom/BASIC_1Z002.mzt testsw/SPY0011.mzt', tape_note_test: 'rom/IPL.ROM testsw/Aerial.mzt testsw/RUPTUS.mzt',
  green_note_test: 'testsw/Aerial.mzt', sheath_ui_test: 'testsw/PAQLEE.MZT', sheath_disk_ui_test: 'testsw/MZ-2000_S-OS_SWORD_J1300.d88',
  reset_all_test: 'rom/IPL.ROM',
};
// Seconds each group's tests took on GitHub (December 2026, ubuntu-latest); only used to pack groups into jobs.
const EST = { emu: 30, basic: 20, kb: 340, autosave: 125, autosave2: 25, demo: 110, demo2: 25, pad: 80, pad2: 108,
  ui_a: 150, ui_b: 122, ui_c: 60 };
const SHARD_S = 480;  // aim for jobs of about 8 minutes: fewer round-ups, while a full run still ends in ~9 minutes
function shards(groups) {
  if (!groups.length) return [];
  const n = Math.max(1, Math.ceil(groups.reduce((t, g) => t + (EST[g] || 120), 0) / SHARD_S));
  const bins = Array.from({ length: n }, () => ({ s: 0, g: [] }));
  for (const g of groups.slice().sort((a, b) => (EST[b] || 120) - (EST[a] || 120))) {
    const b = bins.reduce((m, x) => (x.s < m.s ? x : m)); b.s += EST[g] || 120; b.g.push(g);
  }
  return bins.filter(b => b.g.length).map(b => ALL.filter(g => b.g.includes(g)).join('+'));
}
const BROWSER = ['kb', 'autosave', 'autosave2', 'demo', 'demo2', 'pad', 'pad2', 'ui_a', 'ui_b', 'ui_c'];
// First matching rule decides a file.  `[]` = nothing to test (check_public always runs on its own).
// A file that matches no rule means "all", so a new kind of file is never skipped by accident.
const RULES = [
  [/^(\.github\/workflows\/tests\.yml|test\/ci\.sh|tools\/ci_plan\.js|tools\/ci_basic_out\.js)$/, ALL],
  [/^test\/([A-Za-z0-9_]+)\.js$/, m => ALL.filter(g => GROUPS[g].split(' ').includes(m[1]))], // only the test itself
  [/^(README\.md|.*\.md|.*\.txt|LICENSE.*|py_model\/.*|tools\/(export_public\.sh|wav2mzt\.py|demo_thumbs\.js|basic_trace\.js|play_pages\.py|rom_tests\.sh))$/, []],
  [/^web\/play\//, ['ui_a']],                                    // the link pages (tools/play_pages.py): url_demo_test
  [/^web\/(img|icons)\/|^web\/(manifest\.webmanifest|sw\.js)$/, ['ui_a', 'ui_b', 'ui_c', 'autosave', 'autosave2']],
  [/^web\/js\/gamepad\.js$/, ['pad', 'pad2']],
  [/^web\/(index\.html|js\/ui\.js)$/, ['emu'].concat(BROWSER)],
  [/^web\/demo\//, ['emu', 'demo', 'demo2', 'autosave', 'autosave2', 'pad', 'pad2']],
  [/^(basic2k\/|web\/js\/basic2k\.js$)/, ['basic']],
  [/^(tools\/zasm\.js|test\/zasm\/.*)$/, ['basic', 'emu']],   // the assembler: its test (with 2K BASIC) is in basic; the monitor's in emu
  [/^monitor\//, ['emu', 'ui_a']],                               // the player's own MZ-80K / 700 monitors (web/js/mon80k.js, mon700.js: all, as web/js)
  // everything else under web/js (mz, z80, state, fdc, tape, store, ...) and anything unknown: all
];
function plan(files, forceAll) {
  if (forceAll) return ALL;
  const out = new Set();
  for (const f of files.filter(Boolean)) {
    let hit = null;
    for (const [re, v] of RULES) { const m = re.exec(f); if (m) { hit = typeof v === 'function' ? v(m) : v; break; } }
    if (hit === null) return ALL;
    hit.forEach(g => out.add(g));
  }
  return ALL.filter(g => out.has(g));
}
function tests(g) {
  if (g === 'all') return ALL.flatMap(x => GROUPS[x].split(' '));
  const parts = g.split('+'); if (parts.some(x => !GROUPS[x])) return [];
  return parts.flatMap(x => GROUPS[x].split(' ')).filter(Boolean);
}
module.exports = { GROUPS, ROM_TESTS, plan, tests, shards };
if (require.main === module) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === 'tests') {
    const t = tests(arg); if (!t.length) { console.error('unknown group ' + arg); process.exit(2); }
    const all = tests('all'); if (new Set(all).size !== all.length) { console.error('a test is in two groups'); process.exit(2); }
    console.log(t.join(' '));
  } else if (cmd === 'romtests') {
    const all = tests('all'), lost = Object.keys(ROM_TESTS).filter(x => !all.includes(x));
    if (lost.length) { console.error('ROM_TESTS not in any group: ' + lost.join(' ')); process.exit(2); }
    const t = tests(arg || 'all'); if (!t.length) { console.error('unknown group ' + arg); process.exit(2); }
    console.log(t.filter(x => ROM_TESTS[x]).join(' '));
  } else if (cmd === 'need') console.log(ROM_TESTS[arg] || '');
  else if (cmd === 'groups') console.log(JSON.stringify(ALL));
  else if (cmd === 'shards') console.log(JSON.stringify(shards(arg === 'all' ? ALL : plan(require('fs').readFileSync(0, 'utf8').split('\n')))));
  else if (cmd === 'plan') console.log(JSON.stringify(plan(require('fs').readFileSync(0, 'utf8').split('\n'), arg === 'all')));
  else { console.error('usage: ci_plan.js tests GROUP|A+B|all | romtests GROUP|A+B|all | need TEST | plan [all] < files | shards [all] < files | groups'); process.exit(2); }
}
