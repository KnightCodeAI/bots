import type { SiteRules } from "@heygofer/protocol";

const within = (host: string, site: string) => host === site || host.endsWith(`.${site}`);

export function siteRuleRefusal(url: string, rules: SiteRules | undefined): string | undefined {
	if (!rules || (!rules.only && !rules.never?.length)) return undefined;
	let host: string;
	try {
		host = new URL(url).hostname.toLowerCase().replace(/\.$/, "");
	} catch {
		return undefined;
	}
	const tail =
		"Tell the owner which site you need and why, or find what you need on a site the rules allow; do not try another way to reach it.";
	if (rules.never?.some((site) => within(host, site)))
		return `${host} is on the sites the owner never lets you open. ${tail}`;
	if (rules.only && !rules.only.some((site) => within(host, site)))
		return rules.only.length
			? `The owner lets you open only ${rules.only.join(", ")}; ${host} is not one of them. ${tail}`
			: `The owner does not let you open any site. ${tail}`;
	return undefined;
}
