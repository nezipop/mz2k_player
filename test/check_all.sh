#!/bin/sh
# check_all.sh -- the quick checks (about 1 minute).  ZEXDOC / ZEXALL are separate: node test/zex.js test/zexall.com
cd "$(dirname "$0")/.." || exit 1
echo "== LIEBEL: old and new Z80 side by side (60 s)"; node test/lockstep_liebel.js 60 | tail -1
if [ -f rom/IPL.ROM ]; then
  for f in test/disks/*.d88; do [ -f "$f" ] && echo "== IPL ROM vs built-in: $f" && node test/ipl_compare.js "$f" | sed -n '2,3p'; done
fi
if [ -f rom/BASIC.mzt ]; then
  echo "== BASIC tape: built-in IPL"; node test/basic_tape_test.js | tail -1
  [ -f rom/IPL.ROM ] && { echo "== BASIC tape: IPL ROM"; node test/basic_tape_test.js --ipl | tail -1; }
fi
{ [ -f rom80b/eu/IPL.rom ] || [ -f rom80b/IPL.rom ]; } && { echo "== MZ-80B: IPL ROM vs built-in (menu)"; node test/ipl_menu_test.js mz80b | tail -1; }
[ -f rom2200/IPL.ROM ] && { echo "== MZ-2200: IPL ROM vs built-in (menu)"; node test/ipl_menu_test.js mz2200 | tail -1; }
[ -f rom/IPL.ROM ] && { echo "== MZ-2000: IPL ROM vs built-in (menu)"; node test/ipl_menu_test.js mz2000 | tail -1; }
[ -f testsw/BUG_FIRE.mtw ] && { echo "== BUG FIRE (MTW: monitor + recording)"; node test/bugfire_test.js | tail -1; }
echo "== Chrome"; node test/browser_check.js | tail -1
echo "== Chrome: sound at every speed (same pitch)"; node test/speed_sound_test.js | tail -1
[ -f rom/BASIC.mzt ] && { echo "== English keyboard: SHIFT before the key (BASIC)"; node test/kb_race.js | tail -1; }
[ -f rom/BASIC.mzt ] && { echo "== Chrome: screen keyboard 文字 / 機能 (phone width)"; node test/osk_keys_test.js | tail -1; }
[ -f rom/BASIC.mzt ] && { echo "== Chrome: GRPH / カナ keys (Alt, 変換, 右 Alt on US)"; node test/kb_kana_test.js | tail -1; }
[ -f rom/BASIC.mzt ] && { echo "== Chrome: left and right SHIFT"; node test/kb_shift_test.js | tail -1; }
[ -f rom/BASIC.mzt ] && { echo "== Chrome: a lost keyup (Shift / Alt / Cmd): keys let go"; node test/kb_stale_test.js | tail -1; }
echo "== Chrome: game keys free (size, drag, delete; the older rows profile still reads)"; node test/pad_free_test.js | tail -1
echo "== Chrome: external game controller (mocked Gamepad API)"; node test/gamepad_test.js | tail -1
echo "== Chrome: game keys edited with a finger (taps, drag, the page stays still)"; node test/pad_touch_test.js | tail -1
echo "== Chrome: the demo games' presets (pad, one button per action, the keys pressed)"; node test/pad_presets_test.js | tail -1
[ -f rom/BASIC.mzt ] && { echo "== Chrome: English keyboard (BASIC)"; node test/kb_us_test.js | tail -1; echo "== Chrome: English keyboard, typed fast (40 ms)"; KB_DELAY=40 node test/kb_us_test.js | tail -1; }
[ -f rom/BASIC_1Z002.mzt ] && [ -f testsw/BlackOnion.cas ] && { echo "== Chrome: EmuZ .cas (MZ-1Z002 + BLACK ONION)"; node test/cas_test.js | tail -1; }
[ -f rom/BASIC_1Z002.mzt ] && [ -f testsw/SPY0011.mzt ] && { echo "== Chrome: SPY 0011 (MZ-1Z002, CONSOLE C80)"; node test/spy_test.js | tail -1; }
ls testsw/*.mze >/dev/null 2>&1 && { echo "== Chrome: EmuZ-2000 TF .mze (BLACK ONION / SPY 0011)"; node test/mze_test.js | tail -1; }
[ -d testsw ] && [ -f rom/FONT.ROM ] && { echo "== MZ-80B (testsw/)"; node test/mz80b_test.js; }
echo "== Chrome: green monitor note (testsw/Aerial.mzt)"; node test/green_note_test.js | tail -1
echo "== Chrome: tape note + IPL slots (testsw/Aerial.mzt, RUPTUS.mzt)"; node test/tape_note_test.js | tail -1
echo "== SHEATH (testsw/PAQLEE.MZT)"; node test/sheath_test.js | tail -1
echo "== Chrome: SHEATH in the page"; node test/sheath_ui_test.js | tail -1
echo "== Chrome: the demos (PC and phone widths)"; node test/demo_check.js | tail -1
echo "== Chrome: 初期に戻す (settings, drives, cards back; ROMs, states, keys kept)"; node test/reset_all_test.js | tail -1
[ -f rom/IPL.ROM ] && { echo "== IPL ROM: a tape starts by itself (romAutoTape)"; node test/rom_autotape_test.js | tail -1; }
echo "== tape: FF, APSS, auto play, auto rewind"; node test/tape_ff_apss_test.js | tail -1
echo "== tape: WAV forms (24 / 32 bit, float, one side of stereo...)"; node test/tape_wavforms_test.js | tail -1
echo "== expansion devices: printer, MZ-1R12, MZ-1R13"; node test/ext_devices_test.js | tail -1
[ -f rom/KANJI.ROM ] && { echo "== the real MZ-1R13 ROMs (rom/KANJI.ROM, KANJIDIC.ROM)"; node test/kanji_rom_test.js | tail -1; }
echo "== Chrome: expansion devices in the page"; node test/ext_ui_test.js | tail -1
echo "== which IPL ROM (by its code)"; node test/ipl_kind_test.js | tail -1
echo "== SHEATH disks against the real S-OS (testsw/MZ-2000_S-OS_SWORD_J1300.d88)"; node test/sheath_disk_test.js | tail -1
echo "== Chrome: an S-OS disk opened in the page"; node test/sheath_disk_ui_test.js | tail -1
echo "== Chrome: 2K BASIC in the page (testsw/basic)"; node test/basic2k_ui_test.js | tail -1
echo "== Chrome: 走査線 (なし / 弱 / 強; none on a small screen)"; node test/scanline_test.js | tail -1
echo "== Chrome: the screen fits a notebook's window"; node test/screen_fit_test.js | tail -1
echo "== Chrome: screen keyboard labels (SHIFT, カナ) + the MZ-80B's green monitor"; node test/osk_labels_test.js | tail -1
echo "== Chrome: the machine picture before the first start (img/machine/)"; node test/machine_art_test.js | tail -1
echo "== Chrome: 機種 from the menu: disks and tapes out, the new machine empty"; node test/model_switch_test.js | tail -1
echo "== Chrome: 自動セーブ (a minute of play, 続きから, hidden) + backup file (about 2 min)"; node test/autosave_test.js | tail -1
echo "== Chrome: playing with a pad (screen kept on, Select + L1 / R1, 全画面)"; node test/pad_finish_test.js | tail -1
echo "== what would be published (by rule)"; node tools/check_public.js | tail -1
echo "== Chrome: opening a .zip (disks, tapes, Shift_JIS names)"; node test/zip_test.js | tail -1
echo "== Chrome: each game's own settings (monitor, scan lines, dots, speed, pad buttons)"; node test/game_settings_test.js | tail -1
echo "== Chrome: the quick UI fixes (start words, links, header, empty slots)"; node test/ui_polish_test.js | tail -1
echo "== Chrome: UI plan B (notes behind ?, demo strip, four settings parts, wide layout)"; node test/layout_b_test.js | tail -1
