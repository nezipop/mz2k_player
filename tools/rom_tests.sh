#!/bin/sh
# rom_tests.sh -- the tests CI cannot run: the ones that need the user's Sharp ROMs (rom/, rom80b/, rom2200/, rom80k/,
#   rom700/) or software received from others (testsw/).  None of these files may ever be committed (.gitignore has them).
#   Run it before merging a change to anything they check, and paste the last lines into the pull request.
#
#   sh tools/rom_tests.sh [files.zip] [--all | --base REF | --groups A+B]
#     files.zip   a zip whose top folders are rom/ rom80b/ rom2200/ rom80k/ rom700/ testsw/ (unpacked here first;
#                 anything else in it is refused)
#     --base REF  pick the groups from the files changed since REF (default origin/main), as CI does (tools/ci_plan.js)
#     --all       every group;  --groups emu+basic  those groups
#   Also, with the files there: the key tests again on the real MZ-1Z001 (CI runs them on 2K BASIC), and the tools
#   check_all.sh runs by hand (IPL ROM vs built-in IPL on test/disks, BASIC from tape, the 80B / 2200 IPL menus).
#   Environment: PW (playwright module), CHROME (browser binary), MZ80K_GAME / MZ700_GAME (passed on to mon80k / mon700).
cd "$(dirname "$0")/.." || exit 1
zip=""; mode=base; base=origin/main; groups=""
while [ $# -gt 0 ]; do
  case "$1" in
    --all) mode=all ;;
    --base) mode=base; base="$2"; shift ;;
    --groups) mode=groups; groups="$2"; shift ;;
    *.zip) zip="$1" ;;
    *) echo "usage: sh tools/rom_tests.sh [files.zip] [--all | --base REF | --groups A+B]"; exit 2 ;;
  esac; shift
done
if [ -n "$zip" ]; then
  bad=$(unzip -Z1 "$zip" | grep -Ev '^(rom|rom80b|rom2200|rom80k|rom700|testsw)/' | head -n 3)
  if [ -n "$bad" ]; then echo "refused: $zip has files outside rom*/ and testsw/: $bad"; exit 2; fi
  unzip -oq "$zip" || exit 2
fi
[ -f basic2k/out/2KBASIC.mzt ] || node tools/ci_basic_out.js >/dev/null
case $mode in
  all) groups=all ;;
  base) groups=$( { git diff --name-only "$base"...HEAD; git diff --name-only HEAD; git ls-files -o --exclude-standard; } 2>/dev/null \
          | sort -u | node tools/ci_plan.js plan | tr -d '[]"' | tr ',' '+') ;;
esac
if [ -z "$groups" ]; then echo "実ROMテスト: no group needs them for the files changed since $base"; exit 0; fi
TESTS=$(node tools/ci_plan.js romtests "$groups") || exit 2
mkdir -p test/rom-logs
ok=""; ng=""; skip=""; part=""
missing() {  # the files a test looks for (tools/ci_plan.js ROM_TESTS) that are not here
  m=""; for w in $(node tools/ci_plan.js need "$1" | sed 's/([^)]*)//g'); do
    case "$w" in *'*'*) ls $w >/dev/null 2>&1 || m="$m $w" ;; *) [ -e "$w" ] || m="$m $w" ;; esac; done; echo "$m"; }
run() {  # name log command...
  n="$1"; log="test/rom-logs/$2.log"; shift 2
  timeout 900 "$@" > "$log" 2>&1; rc=$?
  if [ $rc -ne 0 ] || grep -Eq '(^|[^A-Za-z])(FAIL|NG)([^A-Za-z]|$)|FAILED' "$log"; then
    ng="$ng; $n"; echo "NG    $n (exit $rc): $(tail -n 1 "$log" | cut -c1-100)"
    grep -E '(^|[^A-Za-z])(FAIL|NG)([^A-Za-z]|$)|FAILED|Error' "$log" | head -n 6 | sed 's/^/        /'
  elif [ "$(grep -civ 'skip' "$log")" -eq 0 ]; then
    skip="$skip; $n"; echo "skip  $n: needs $(node tools/ci_plan.js need "${n%% *}")"
  elif grep -qi 'skip' "$log"; then
    part="$part; $n"; echo "part  $n: $(grep -i 'skip' "$log" | head -n 1 | cut -c1-100)"
  elif [ -n "$(missing "${n%% *}")" ]; then
    part="$part; $n"; echo "part  $n: ran without$(missing "${n%% *}")"
  else ok="$ok; $n"; echo "ok    $n: $(tail -n 1 "$log" | cut -c1-100)"; fi
}
echo "== groups: $groups"
for t in $TESTS; do run "$t" "$t" node "test/$t.js"; done
case "+$groups+" in *+kb+*|+all+) if [ -f rom/BASIC.mzt ]; then
  for t in kb_race kb_us_test kb_kana_test kb_shift_test kb_stale_test osk_keys_test; do
    run "$t (MZ-1Z001)" "$t.real" env MZ_BASIC=rom/BASIC.mzt node "test/$t.js"; done
fi ;; esac
case "+$groups+" in *+emu+*|+all+)
  if [ -f rom/IPL.ROM ]; then
    for d in test/disks/*.d88; do run "ipl_compare $(basename "$d")" "ipl_compare.$(basename "$d")" node test/ipl_compare.js "$d"; done
    [ -f rom/BASIC.mzt ] && run "basic_tape_test --ipl" basic_tape_ipl node test/basic_tape_test.js --ipl
  fi
  [ -f rom/BASIC.mzt ] && run "basic_tape_test" basic_tape node test/basic_tape_test.js
  { [ -f rom80b/eu/IPL.rom ] || [ -f rom80b/IPL.rom ]; } && run "ipl_menu_test mz80b" ipl_menu_80b node test/ipl_menu_test.js mz80b
  [ -f rom2200/IPL.ROM ] && run "ipl_menu_test mz2200" ipl_menu_2200 node test/ipl_menu_test.js mz2200
;; esac
cnt() { printf %s "$1" | tr -cd ";" | wc -c | tr -d " "; }   # entries are "; name" (a name may hold a space)
echo
echo "実ROMテスト: sh tools/rom_tests.sh (groups: $groups, $(git rev-parse --short HEAD))"
echo "ok $(cnt "$ok") / NG $(cnt "$ng") / part skipped $(cnt "$part") / skipped (no files) $(cnt "$skip")"
[ -n "$ng" ] && echo "NG: ${ng#; }"
[ -n "$part" ] && echo "part: ${part#; }"
[ -n "$skip" ] && echo "skipped: ${skip#; }"
[ -z "$ng" ]
