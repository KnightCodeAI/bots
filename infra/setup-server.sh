#!/bin/sh
# Sets up HeyGofer on a fresh Ubuntu 24.04 server: installs it into /opt/heygofer with install.sh and, given a domain,
# serves it over HTTPS with Caddy. infra/cloud-init/user-data.yaml runs it on first boot; it is safe to run again.
#
#   sh setup-server.sh --domain bots.example.com --owner you@example.com [--docker-computers]
#
# The domain and sandbox-<domain> must point at this server. Without --domain, HeyGofer listens on 127.0.0.1:8080
# only; reach it with `ssh -N -L 8080:127.0.0.1:8080 root@<server>` and http://127.0.0.1:8080.
set -eu

domain=""
owner=""
extra=""
dir=${BOTS_DIR:-/opt/heygofer}
raw=${BOTS_RAW_URL:-https://raw.githubusercontent.com/KnightCodeAI/heygofer/main/infra}

while [ $# -gt 0 ]; do
	case "$1" in
	--domain) domain=${2-}; shift 2 ;;
	--owner) owner=${2-}; shift 2 ;;
	--docker-computers) extra="--docker-computers"; shift ;;
	*) echo "unknown option: $1" >&2; exit 1 ;;
	esac
done

[ "$(id -u)" = 0 ] || { echo "Run as root." >&2; exit 1; }
for tool in docker curl; do
	command -v "$tool" >/dev/null || { echo "$tool is not installed (cloud-init's packages: line installs it)." >&2; exit 1; }
done

mkdir -p "$dir"
[ -f "$dir/install.sh" ] || curl -fsSL --connect-timeout 20 --max-time 300 --retry 3 "$raw/install.sh" -o "$dir/install.sh"
if [ -n "$domain" ]; then origin="https://$domain"; else origin="http://127.0.0.1:8080"; fi
if [ -f "$dir/compose/.env" ]; then
	if [ -n "$domain" ]; then
		sed -i "s|^APP_ORIGIN=.*|APP_ORIGIN=$origin|" "$dir/compose/.env"
		grep -q '^APP_ORIGIN=' "$dir/compose/.env" || echo "APP_ORIGIN=$origin" >>"$dir/compose/.env"
	fi
	BOTS_DIR="$dir" sh "$dir/install.sh" $extra
else
	[ -n "$owner" ] || { echo "--owner is required on the first run (the email address that signs in)" >&2; exit 1; }
	BOTS_DIR="$dir" sh "$dir/install.sh" --origin "$origin" --owner "$owner" $extra
fi

if [ -n "$domain" ]; then
	command -v caddy >/dev/null || { echo "Caddy is not installed, so $origin is not served. Install it, then run this again." >&2; exit 1; }
	mkdir -p /etc/caddy
	cat >/etc/caddy/Caddyfile <<CADDY
$domain, sandbox-$domain {
	reverse_proxy 127.0.0.1:8080
}
CADDY
	if command -v systemctl >/dev/null && systemctl is-system-running >/dev/null 2>&1; then
		systemctl enable caddy >/dev/null 2>&1 || true
		systemctl reload caddy 2>/dev/null || systemctl restart caddy
	fi
	echo "Caddy serves $origin and https://sandbox-$domain, with certificates once their DNS points here."
fi
echo "Next: open $origin, enter $(sed -n 's/^OWNER_EMAIL=//p' "$dir/compose/.env" | tail -n 1) and press \"Get a code\"."
