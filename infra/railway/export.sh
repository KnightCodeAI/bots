#!/usr/bin/env bash
set -euo pipefail

out="${1:?usage: export.sh <out-dir> [<commit>]}"
commit="${2:-HEAD}"
root=$(git rev-parse --show-toplevel)
if [ -e "$out" ] && [ -n "$(ls -A "$out" 2>/dev/null)" ]; then
	echo "$out is not empty" >&2
	exit 1
fi
mkdir -p "$out"
git -C "$root" archive "$commit" | tar -x -C "$out"
pin=$(git -C "$root" rev-parse "$commit:vendor/knightcode")
git -C "$root/vendor/knightcode" cat-file -e "$pin^{commit}"
mkdir -p "$out/vendor/knightcode"
git -C "$root/vendor/knightcode" archive "$pin" | tar -x -C "$out/vendor/knightcode"
echo "exported $(git -C "$root" rev-parse --short "$commit") with engine ${pin:0:9} to $out"
