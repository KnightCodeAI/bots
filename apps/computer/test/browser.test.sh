#!/usr/bin/env bash
set -euo pipefail
export MSYS_NO_PATHCONV=1 # Git Bash on Windows would rewrite the container paths below.

native() { (cd "$1" && (pwd -W 2>/dev/null || pwd)); }
here="$(cd "$(dirname "$0")" && pwd)"
app="$(native "$here/../..")"
repo="$(native "$here/../../..")"
image="${KB_COMPUTER_IMAGE:-knightcode-bots-computer:test}"
name="kb-browser-test-$$"
token="$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')"
user="bot_00000000000000c3"

[ -n "${KB_COMPUTER_IMAGE:-}" ] || docker build -q -f "$app/computer/Dockerfile" -t "$image" "$repo" >/dev/null
docker run -d --rm --name "$name" -e BRIDGE_TOKEN="$token" -p 127.0.0.1::8080 "$image" >/dev/null
trap 'docker logs "$name" 2>&1 | grep -E "bridge:" | tail -20 || true; docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
port="$(docker port "$name" 8080/tcp | head -1 | sed 's/.*://')"
base="http://127.0.0.1:${port}"
for _ in $(seq 1 60); do
	curl -sf "$base/health" >/dev/null && break
	sleep 1
done
curl -sf "$base/health" >/dev/null || { echo "FAIL: the bridge did not start"; exit 1; }

docker cp "$(native "$here")/browser-fixture.py" "$name:/tmp/browser-fixture.py"
docker exec -d "$name" python3 /tmp/browser-fixture.py
for _ in $(seq 1 30); do
	docker exec "$name" curl -sf http://127.0.0.1:8765/ >/dev/null && break
	sleep 1
done

curl -s -H "x-bridge-token: $token" -X POST "$base/browser?user=$user" -d '{"action":"location"}' >/dev/null
docker exec "$name" runuser -u "$user" -- bash -c 'echo upload me > ~/up.txt'

(cd "$app" && bun computer/test/browser-check.ts "$base" "$token" "$user")
