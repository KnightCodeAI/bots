export const BLOCKED_PORTS = [25, 3333, 4444, 5555, 7777, 14444, 14433, 45700] as const;

export const BLOCKED_HOSTS = [
	"pool.minexmr.com",
	"xmr.nanopool.org",
	"xmr-eu1.nanopool.org",
	"xmr-us-east1.nanopool.org",
	"pool.supportxmr.com",
	"gulf.moneroocean.stream",
	"xmrpool.eu",
	"monerohash.com",
	"eth.2miners.com",
	"rvn.2miners.com",
	"stratum.antpool.com",
	"btc.f2pool.com",
	"ss.antpool.com",
	"mine.c3pool.com",
	"auto.c3pool.org",
] as const;

export const CONNECTIONS_PER_SECOND = 50;

export function netguardConfig(): string {
	return [`rate ${CONNECTIONS_PER_SECOND}`, ...BLOCKED_PORTS.map((port) => `port ${port}`)].join("\n") + "\n";
}

export function hostsBlock(): string {
	return BLOCKED_HOSTS.flatMap((host) => [`0.0.0.0 ${host}`, `:: ${host}`]).join("\n") + "\n";
}
