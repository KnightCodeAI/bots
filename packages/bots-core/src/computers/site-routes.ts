// Other ways to the same goal when a site keeps the bot out: its own API, a connected app, another site. A hint for
// common sites first, then the general advice. Adapted from dusk bot (https://github.com/DuskBotAI/duskbot),
// server/host/site-block-ladder.ts, used with its maintainer's permission (see THIRD-PARTY-NOTICES.md).

/** Common sites that offer a better route than their web page; a hint, not a rule. */
const SITE_ROUTES: ReadonlyArray<readonly [RegExp, string]> = [
	[/(^|\.)github\.com$/, "use the GitHub connected app (use_app), or api.github.com with web_fetch"],
	[/(^|\.)google\.[a-z.]+$/, "use web_search rather than Google's page"],
	[/(^|\.)(youtube\.com|youtu\.be)$/, "use the YouTube connected app, or read the video's details with web_fetch"],
	[/(^|\.)(x\.com|twitter\.com)$/, "use the X connected app"],
	[/(^|\.)linkedin\.com$/, "use the LinkedIn connected app"],
	[/(^|\.)reddit\.com$/, "use the Reddit connected app, or add .json to the page's address with web_fetch"],
	[/(^|\.)(instagram\.com|facebook\.com|threads\.net)$/, "use the matching connected app"],
	[/(^|\.)wikipedia\.org$/, "use the Wikipedia API (https://en.wikipedia.org/w/api.php) with web_fetch"],
	[/(^|\.)amazon\.[a-z.]+$/, "search for the product with web_search, or check another shop"],
];

const hostOf = (url: string | undefined) => {
	try {
		return url ? new URL(url).hostname.replace(/^www\./, "") : undefined;
	} catch {
		return undefined;
	}
};

/** Other ways to the same goal, for a site that keeps a bot out: the site's own hint first, then the general ones. */
export function otherRoutesHint(url: string | undefined): string {
	const site = hostOf(url);
	const own = site ? SITE_ROUTES.find(([pattern]) => pattern.test(site))?.[1] : undefined;
	return [
		...(own ? [`For ${site}: ${own}.`] : []),
		"Other routes: the site's official API (web_fetch); a connected app that does the same job (use_app); another site or service with the same information (web_search).",
	].join(" ");
}

/** What the bot does about a site that refuses it outright. */
export const blockedAdvice = (url: string | undefined) =>
	`This site refuses automated visitors: waiting, reloading or the owner taking over your screen will not change that, so do not ask them to. ${otherRoutesHint(url)} If none of these fits, tell the owner in one line that the site blocks bots and what you did instead.`;
