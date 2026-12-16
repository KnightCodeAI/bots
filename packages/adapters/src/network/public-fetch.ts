import { lookup as dnsLookup } from "node:dns";
import { isIP, type LookupFunction } from "node:net";
import { isPublicHost } from "@heygofer/core/web";
import { Agent, buildConnector, fetch as undiciFetch } from "undici";

type Resolved = { address: string; family: number };
export type ResolveHostname = (hostname: string) => Promise<Resolved[]>;

const systemResolve: ResolveHostname = (hostname) =>
	new Promise((resolve, reject) =>
		dnsLookup(hostname, { all: true }, (error, addresses) => (error ? reject(error) : resolve(addresses))),
	);

export class PrivateAddressRefused extends Error {
	constructor(hostname: string, address: string) {
		super(`${hostname} (${address}) is a private address; connectors may only reach public ones`);
		this.name = "PrivateAddressRefused";
	}
}

export function addressCheckedLookup(resolve: ResolveHostname, allowPrivate: readonly string[]): LookupFunction {
	return (hostname, options, callback) => {
		void resolve(hostname)
			.then((addresses) => {
				if (addresses.length === 0) throw new Error(`${hostname} does not resolve`);
				if (!allowPrivate.includes(hostname))
					for (const { address } of addresses)
						if (!isPublicHost(address)) throw new PrivateAddressRefused(hostname, address);
				const family = typeof options.family === "number" ? options.family : 0;
				const candidates = addresses.filter((entry) => family === 0 || entry.family === family);
				if (candidates.length === 0) throw new Error(`${hostname} has no address of family ${family}`);
				if (options.all) callback(null, candidates);
				else callback(null, candidates[0]!.address, candidates[0]!.family);
			})
			.catch((error: unknown) => callback(error instanceof Error ? error : new Error(String(error)), "", 0));
	};
}

export function publicOnlyFetch(
	allowPrivate: readonly string[] = [],
	resolve: ResolveHostname = systemResolve,
): (url: URL, init: RequestInit) => Promise<Response> {
	const hostnames = allowPrivate.map((host) => host.replace(/:\d+$/, "").replace(/^\[|\]$/g, ""));
	const connector = buildConnector({ lookup: addressCheckedLookup(resolve, hostnames) });
	const dispatcher = new Agent({
		connect: (options, callback) => {
			const host = options.hostname.replace(/^\[|\]$/g, "");
			if (isIP(host) && !hostnames.includes(host) && !isPublicHost(host))
				return callback(new PrivateAddressRefused(host, host), null);
			connector(options, callback);
		},
	});
	return (url, init) => {
		if (process.versions.bun)
			return Promise.reject(
				new Error("Bun's fetch ignores the address check; run connectors and site access under Node"),
			);
		return undiciFetch(url, {
			...(init as Parameters<typeof undiciFetch>[1]),
			dispatcher,
		}) as unknown as Promise<Response>;
	};
}
