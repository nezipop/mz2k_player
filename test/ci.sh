#!/bin/sh
# ci.sh -- the checks that need nothing private (no Sharp ROM, no received software): GitHub Actions runs this on every
#   pull request and on main (.github/workflows/tests.yml).  Locally: sh test/ci.sh  (the tests that find rom/ or testsw/
#   then also run their full checks).  A test fails on a non-zero exit, or on FAIL / NG / FAILED in its output.
#   The tests that need those files are listed in tools/ci_plan.js (ROM_TESTS); tools/rom_tests.sh runs them.
#   Left out: basic2k_list_test, basic2k_pic_test (need the SD builds of 2K BASIC: z80as), and the tools that take a ROM
#   or a disk as an argument (ipl_compare, iowait_scan, basic_tape_test, mz80b_test) or only measure (vram_speed).
cd "$(dirname "$0")/.." || exit 1
[ -f basic2k/out/2KBASIC.mzt ] || node tools/ci_basic_out.js
# Which tests: the names given as arguments; else the group in $CI_GROUP (tools/ci_plan.js lists the groups); else all.
TESTS="${*:-$(node tools/ci_plan.js tests "${CI_GROUP:-all}")}"
mkdir -p test/ci-logs
bad=""; n=0
for t in $TESTS; do
  n=$((n + 1)); s=$(date +%s)
  timeout 600 node "test/$t.js" > "test/ci-logs/$t.log" 2>&1; rc=$?
  last=$(tail -n 1 "test/ci-logs/$t.log" | cut -c1-100)
  if [ $rc -ne 0 ] || grep -Eq '(^|[^A-Za-z])(FAIL|NG)([^A-Za-z]|$)|FAILED' "test/ci-logs/$t.log"; then
    bad="$bad $t"; echo "NG   $t ($(( $(date +%s) - s )) s, exit $rc): $last"
    grep -E '(^|[^A-Za-z])(FAIL|NG)([^A-Za-z]|$)|FAILED|Error' "test/ci-logs/$t.log" | head -n 8 | sed 's/^/       /'
  else
    echo "ok   $t ($(( $(date +%s) - s )) s): $last"
  fi
done
# the export check runs on its own in CI (the "public" job), and here only when everything runs
[ -n "$CI_GROUP" ] || node tools/check_public.js || bad="$bad check_public"
if [ -n "$bad" ]; then echo "CI: NG ($n tests):$bad"; exit 1; fi
echo "CI OK ($n tests)"
