#!/bin/sh
set -eu

CHAIN=KCB-COMPUTERS
COMPUTERS=kcb-+

command -v iptables >/dev/null || { echo "iptables is not installed" >&2; exit 1; }
iptables -n -L DOCKER-USER >/dev/null 2>&1 || { echo "Docker's DOCKER-USER chain is missing: start Docker first" >&2; exit 1; }

iptables -N "$CHAIN" 2>/dev/null || iptables -F "$CHAIN"
iptables -A "$CHAIN" -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
# Within a computer network (Docker's own rules, after this chain, still keep one computer network from another).
iptables -A "$CHAIN" -o "$COMPUTERS" -j RETURN
iptables -A "$CHAIN" -p tcp -m multiport --dports 25,465,587,2525 -j DROP
for range in 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 100.64.0.0/10 169.254.0.0/16 224.0.0.0/4; do
	iptables -A "$CHAIN" -d "$range" -j DROP
done

# Routed traffic from a computer (to the internet, other networks, the LAN) passes the chain; traffic to this host
# itself does not route, so INPUT drops it.
iptables -C DOCKER-USER -i "$COMPUTERS" -j "$CHAIN" 2>/dev/null || iptables -I DOCKER-USER -i "$COMPUTERS" -j "$CHAIN"
iptables -C INPUT -i "$COMPUTERS" -m conntrack --ctstate NEW -j DROP 2>/dev/null ||
	iptables -I INPUT -i "$COMPUTERS" -m conntrack --ctstate NEW -j DROP
echo "Computer firewall in place (chain $CHAIN)."
