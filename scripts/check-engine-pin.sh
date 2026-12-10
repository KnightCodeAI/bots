#!/usr/bin/env bash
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
