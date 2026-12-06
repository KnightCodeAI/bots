#!/usr/bin/env bash
# Writes a clean copy of a commit, with the engine submodule at the commit it pins, for `railway up`: plain `railway
# up` uploads the working tree (other sessions' uncommitted edits included), and `git archive` alone leaves
# vendor/knightcode empty, so the image cannot build.
#
#   infra/bots/railway/export.sh <out-dir> [<commit>]   # commit defaults to HEAD
#   railway up <out-dir> --path-as-root --service api --detach -m "<message>"   # then the same for worker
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
# The submodule checkout must have the pinned commit (git submodule update --init).
git -C "$root/vendor/knightcode" cat-file -e "$pin^{commit}"
mkdir -p "$out/vendor/knightcode"
git -C "$root/vendor/knightcode" archive "$pin" | tar -x -C "$out/vendor/knightcode"
echo "exported $(git -C "$root" rev-parse --short "$commit") with engine ${pin:0:9} to $out"
