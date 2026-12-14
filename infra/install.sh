#!/bin/sh
set -eu

here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/.." && pwd)
compose_dir="$here/compose"
env_file="$compose_dir/.env"
origin=""
owner=""
docker_computers=false

usage() {
	sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//'
	exit "${1:-0}"
}

while [ $# -gt 0 ]; do
	case "$1" in
	--origin) origin=${2:?--origin needs a value}; shift 2 ;;
	--owner) owner=${2:?--owner needs a value}; shift 2 ;;
	--docker-computers) docker_computers=true; shift ;;
	-h | --help) usage ;;
	*) echo "unknown option: $1" >&2; usage 1 ;;
	esac
done

command -v docker >/dev/null || { echo "Docker is not installed: https://docs.docker.com/engine/install/" >&2; exit 1; }
docker compose version >/dev/null 2>&1 || { echo "Docker Compose v2 is not installed" >&2; exit 1; }

hex() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }
base64_bytes() { head -c "$1" /dev/urandom | base64 | tr -d '\n'; }

set_key() {
	awk -v key="$1" -v value="$2" 'BEGIN { done = 0 }
		index($0, key "=") == 1 { print key "=" value; done = 1; next }
		{ print }
		END { if (!done) print key "=" value }' "$env_file" >"$env_file.tmp"
	mv "$env_file.tmp" "$env_file"
}

if [ -f "$env_file" ]; then
	echo "Keeping $env_file (delete it to start over; the database and files keep the old secrets)."
else
	[ -n "$origin" ] || { echo "--origin is required on the first run (the address people open, https://...)" >&2; exit 1; }
	[ -n "$owner" ] || { echo "--owner is required on the first run (the email address that signs in)" >&2; exit 1; }
	umask 077
	cp "$compose_dir/.env.example" "$env_file"
	set_key APP_ORIGIN "$origin"
	set_key SIGNUPS closed
	set_key OWNER_EMAIL "$owner"
	set_key BOTS_DB_OWNER_PASSWORD "$(hex 24)"
	set_key BOTS_DB_RUNTIME_PASSWORD "$(hex 24)"
	set_key SESSION_SECRET "$(hex 32)"
	set_key ENCRYPTION_KEY "$(base64_bytes 32)"
	set_key S3_SECRET_ACCESS_KEY "$(hex 24)"
	set_key COMPUTER_SUPERVISOR_TOKEN "$(hex 24)"
	set_key INBOUND_MAIL_SECRET "$(hex 32)"
	if [ "$docker_computers" = true ]; then set_key COMPUTER_PROVIDER docker; fi
	echo "Wrote $env_file. Copy ENCRYPTION_KEY somewhere safe: without it no file or secret can be read again."
fi

unused=$(awk 'NR == FNR {
		while (match($0, /\$\{[A-Z0-9_]+/)) { seen[substr($0, RSTART + 2, RLENGTH - 2)] = 1; $0 = substr($0, RSTART + RLENGTH) }
		next
	}
	/^[A-Z0-9_]+=./ { key = substr($0, 1, index($0, "=") - 1); if (!(key in seen)) print key }' \
	"$compose_dir/docker-compose.yml" "$env_file" | tr '\n' ' ')
if [ -n "$unused" ]; then
	echo "These settings in $env_file reach no service, so they do nothing: $unused" >&2
	echo "Check their spelling against $compose_dir/.env.example." >&2
fi

cd "$repo"
compose="docker compose -f $compose_dir/docker-compose.yml --env-file $env_file"
if [ "$docker_computers" = true ]; then
	docker build -f apps/computer/Dockerfile -t knightcode-computer:local .
	$compose --profile docker-computers up -d --build
	if [ "$(id -u)" = 0 ]; then
		sh "$here/computer-firewall.sh"
	else
		sudo sh "$here/computer-firewall.sh"
	fi
else
	$compose up -d --build
fi

value_of() { sed -n "s/^$1=//p" "$env_file" | tail -n 1; }
port=$(value_of BOTS_API_PORT)
echo "Bots is starting on 127.0.0.1:${port:-8080}. Put a TLS proxy in front of it for $(value_of APP_ORIGIN)"
echo "(infra/README.md has a Caddy example)."
if [ -z "$(value_of CLOUDFLARE_EMAIL_API_TOKEN)" ]; then
	echo "No mail service is set up, so sign-in codes go to the API's log. Open the site, enter $(value_of OWNER_EMAIL),"
	echo "then read the code with: docker compose -f $compose_dir/docker-compose.yml logs api | grep \"sign-in code\""
fi
