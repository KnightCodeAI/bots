#!/usr/bin/env bash
# Checks that the engine submodule (vendor/knightcode) pins a commit the public KnightCode repository has on `main`,
# so Bots never runs on engine code that exists only here. Private engine patches are not allowed: an engine change
# lands in the public repository first, then this repository moves the pin.
#
#   scripts/check-engine-pin.sh                      # the pin must be on public main
#   scripts/check-engine-pin.sh --allow-branch NAME  # or on public branch NAME (repeatable), for a pin in review
#
# Reads the pin from the commit being checked (HEAD), not from the working tree.
set -euo pipefail

url="https://github.com/KnightCodeAI/knightcode.git"
branches=(main)
while [ $# -gt 0 ]; do
	case "$1" in
		--allow-branch) branches+=("$2"); shift 2 ;;
		*) echo "unknown argument: $1" >&2; exit 2 ;;
	esac
done

pin=$(git rev-parse HEAD:vendor/knightcode)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git -C "$tmp" init -q
for branch in "${branches[@]}"; do
	# Commits only (no trees or blobs): ancestry is all this needs.
	if ! git -C "$tmp" fetch -q --filter=tree:0 "$url" "refs/heads/$branch:refs/remotes/public/$branch" 2>/dev/null; then
		echo "public branch $branch not found" >&2
		continue
	fi
	if git -C "$tmp" merge-base --is-ancestor "$pin" "public/$branch" 2>/dev/null; then
		if [ "$branch" = main ]; then
			echo "engine pin $pin is on public main"
		else
			echo "engine pin $pin is on public branch $branch, not yet on main"
		fi
		exit 0
	fi
done
echo "engine pin $pin is not on public ${branches[*]}" >&2
exit 1
