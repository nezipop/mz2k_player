#!/bin/sh
# export_public.sh DIR -- copy the public page (web/) into DIR, the working tree of the public repository.
#   Only web/ goes public: no tests, notes, Sharp ROMs or received software.
set -e
[ -n "$1" ] || { echo "usage: $0 DIR" >&2; exit 1; }
src=$(cd "$(dirname "$0")/../web" && pwd)
mkdir -p "$1"
( cd "$1" && find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} + )
( cd "$src" && tar cf - . ) | ( cd "$1" && tar xf - )
# a new version tag on the scripts, so browsers and the GitHub Pages cache do not mix old and new files
v=$(date -u +%Y%m%d%H%M)
sed -i "s/\.js?v=[0-9a-z]*\"/.js?v=$v\"/g" "$1/index.html"
echo "exported $(cd "$1" && find . -type f ! -path './.git/*' | wc -l) files to $1"
