#!/bin/sh
# build.sh -- assemble 2K BASIC: out/2KBASIC.mzt (and .bin), MZ-1Z001's layout, and 2K COLOR BASIC: out/2KBASICC.mzt
#   (and 2kbasicc.bin), MZ-1Z002's (all from 4D00h 1100h higher, and the colour statements), and 2K BASIC 80B:
#   out/2KBASICB.mzt (and 2kbasicb.bin), SB-5520's statements on the MZ-80B's hardware.  Needs z80as (the
#   library's fixed one) in Z80AS or PATH
set -e
cd "$(dirname "$0")/.."
Z=${Z80AS:-z80as}
mkdir -p out
node tools/mkkeytab.js >/dev/null
node tools/mkkmtab.js >/dev/null
node tools/mkkw.js >/dev/null
node tools/mkconst.js >/dev/null
node tools/chkwork.js
cd src
one() {   # one COLOR OUTNAME TITLE MZ80B [SD [SHIFT]]
  printf 'COLOR\tEQU\t%s\nSHIFT\tEQU\t%s\nMZ80B\tEQU\t%s\nSD\tEQU\t%s\n' "$1" "${6:-$( [ "$1" = 1 ] && echo 1100H || echo 0)}" "$4" "${5:-0}" > build.inc
  $Z -o../out/$2.bin 2kbasic.asm 2>&1 | iconv -f cp932 -t utf-8 -c
  $Z -m"$3" -o../out/$(echo $2 | tr a-z A-Z).mzt 2kbasic.asm >/dev/null 2>&1
  node -e "const n=require(\"fs\").statSync(\"../out/$2.bin\").size,lim=0x4D0D+parseInt(\"${6:-$( [ "$1" = 1 ] && echo 1100 || echo 0)}\",16);if(n>lim){console.log(\"$2: the code reaches the line buffer (\"+lim.toString(16)+\"h): ends at \"+n.toString(16)+\"h\");process.exit(1)}"
  ls -l ../out/$(echo $2 | tr a-z A-Z).mzt | awk '{print "out/'$(echo $2 | tr a-z A-Z)'.mzt", $5, "bytes"}'
}
one 0 2kbasic "2K BASIC" 0
one 1 2kbasicc "2K COLOR BASIC" 0
one 0 2kbasicb "2K BASIC 80B" 1
one 0 2kbasicsd "2K BASIC SD" 0 1 100H
one 1 2kbasiccsd "2K COLOR BAS SD" 0 1 1100H
rm -f build.inc
node ../tools/mkweb.js
