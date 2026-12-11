import { getDomain } from "tldts";

export function loginSite(host: string): string {
	const name = host.toLowerCase().replace(/\.$/, "");
	return getDomain(name, { allowPrivateDomains: true }) ?? name;
}
